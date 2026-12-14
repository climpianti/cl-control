"""CL Control user-specific dashboard projections and scope rules.

These profiles limit CL Control's own interface and WebSocket commands only.
They do not change native Home Assistant permissions or protect native HA APIs.
"""
from __future__ import annotations

from copy import deepcopy
from typing import Any

SYSTEMS = ("lights", "covers", "climate", "media", "cameras", "energy",
           "security", "outlets", "switches", "fans", "locks", "valves",
           "modes", "commands", "sirens")
MAX_PROFILES = 100
MAX_AREAS = 80
MAX_COMMAND_ENTITIES = 32
COMMAND_DOMAINS = frozenset({'button', 'input_button'})


def normalize_user_access(raw: Any) -> dict[str, Any]:
    """Normalize invalid persisted data into conservative bounded profiles."""
    raw = raw if isinstance(raw, dict) else {}
    stored = raw.get("profiles")
    profiles: dict[str, dict[str, Any]] = {}
    default_access = "full" if raw.get("default_access") == "full" else "restricted"
    if isinstance(stored, dict) and len(stored) > MAX_PROFILES:
        default_access = "restricted"
    if isinstance(stored, dict):
        for uid, item in list(stored.items())[:MAX_PROFILES]:
            if not isinstance(uid, str) or not 1 <= len(uid) <= 128:
                continue
            if not isinstance(item, dict):
                item = {}
            areas = item.get("areas", [])
            systems = item.get("systems", [])
            commands = item.get("command_entities", [])
            profiles[uid] = {
                **({"mode": "full"} if item.get("mode") == "full" else {}),
                "areas": list(dict.fromkeys(
                    value for value in (areas if isinstance(areas, list) else [])
                    if isinstance(value, str) and 1 <= len(value) <= 128
                ))[:MAX_AREAS],
                "systems": [
                    module for module in SYSTEMS
                    if module in (systems if isinstance(systems, list) else [])
                ],
                # Explicit per-entity grants only: never infer a button from
                # an allowed area or the global "commands" module.
                "command_entities": list(dict.fromkeys(
                    entity_id for entity_id in (commands if isinstance(commands, list) else [])
                    if isinstance(entity_id, str)
                    and len(entity_id) <= 255
                    and entity_id.split(".", 1)[0] in COMMAND_DOMAINS
                    and "." in entity_id
                    and bool(entity_id.split(".", 1)[1])
                ))[:MAX_COMMAND_ENTITIES],
            }
    return {"enabled": raw.get("enabled") is True, "default_access": default_access,
            "profiles": profiles}


def migrate_default_access(raw: Any, existing_user_ids: list[str]) -> dict[str, Any]:
    """Preserve pre-existing denied users when adopting the new default.

    This is called once at integration setup, before serving dashboard requests.
    A legacy disabled policy did not deny anyone and needs no extra profiles.
    """
    policy = normalize_user_access(raw)
    if policy["default_access"] == "full":
        return policy
    profiles = policy["profiles"]
    if policy["enabled"]:
        missing = {uid for uid in existing_user_ids if uid not in profiles}
        if len(profiles) + len(missing) > MAX_PROFILES:
            return policy  # Preserve legacy denial instead of truncating grants.
        for uid in sorted(missing):
            profiles[uid] = {"areas": [], "systems": [], "command_entities": []}
    policy["default_access"] = "full"
    return policy


def user_scope(policy: Any, user_id: str, *, is_admin: bool = False) -> dict[str, Any] | None:
    """Return None if unrestricted; an empty scope means no CL grants."""
    if is_admin:
        return None
    policy = normalize_user_access(policy)
    if not policy["enabled"]:
        return None
    profile = policy["profiles"].get(user_id)
    if profile is not None:
        return None if profile.get("mode") == "full" else profile
    if user_id and policy["default_access"] == "full":
        return None
    return {"areas": [], "systems": [], "command_entities": []}


def allows(scope: dict[str, Any] | None, module: str, area_id: str = "") -> bool:
    """A selected area grants devices in that area; a selected system grants
    all its devices. A selected area AND system yields their intersection.
    Selecting neither grants nothing. Sensitive systems require explicit grant.
    """
    if scope is None:
        return True
    areas = set(scope.get("areas") or [])
    systems = set(scope.get("systems") or [])
    if not areas and not systems:
        return False
    if module in {"security", "locks", "sirens", "commands"}:
        return module in systems and (not areas or area_id in areas)
    return (not systems or module in systems) and (not areas or area_id in areas)


def restricted_dashboard(payload: dict[str, Any], scope: dict[str, Any] | None) -> dict[str, Any]:
    """Build allowed views from known model entities, never copying hidden cards.

    This avoids leaking hidden card configurations (e.g. power sensors, alarm
    settings, hidden entities) in the WebSocket response. Energy is a global
    system and must be explicitly granted; never inferred from an area.
    """
    if scope is None:
        return deepcopy(payload)
    model = payload.get("model") or {}
    config = payload.get("config") or {}
    areas = list(model.get("areas") or [])
    systems = model.get("modules") or {}
    selected_areas = set(scope.get("areas") or [])
    selected_systems = set(scope.get("systems") or [])
    selected_commands = set(scope.get("command_entities") or [])
    have_any = bool(selected_areas or selected_systems or selected_commands)
    # No security/locking controls in the initial beta. These must be
    # audited independently before allowing them on a limited account.
    safe = {"lights", "covers", "climate", "media", "cameras",
            "outlets", "switches", "fans", "valves", "modes"}
    permitted: list[dict[str, Any]] = []
    for module in SYSTEMS:
        if module not in safe:
            continue
        data = systems.get(module) or {}
        for entity in data.get("entities") or []:
            area_id = str(entity.get("area_id") or "")
            if not allows(scope, module, area_id):
                continue
            eid = str(entity.get("entity_id") or "")
            if not eid or "." not in eid:
                continue
            permitted.append({
                "entity_id": eid, "name": entity.get("name") or eid,
                "module": module, "area_id": area_id,
            })

    # Only entries that the full dashboard already discovered as commands
    # are eligible. This also excludes disabled/hidden/unclassified buttons.
    for entity in (systems.get("commands") or {}).get("entities") or []:
        entity_id = str(entity.get("entity_id") or "")
        if (entity_id in selected_commands
                and entity_id.split(".", 1)[0] in COMMAND_DOMAINS):
            permitted.append({
                "entity_id": entity_id, "name": entity.get("name") or entity_id,
                "module": "commands",
                "area_id": str(entity.get("area_id") or ""),
            })

    def tiles(entries: list[dict[str, Any]]) -> list[dict[str, Any]]:
        cards = []
        for entry in entries:
            if entry["module"] == "commands":
                # Never expose a bare native button card: use the per-user
                # command WebSocket with an exact-ID ACL and confirmation.
                cards.append({
                    "type": "custom:cl-control-command-glass-card",
                    "entity": entry["entity_id"], "name": entry["name"],
                    "require_confirmation": True,
                    "use_user_manager_ws": True,
                })
            else:
                cards.append({
                    "type": "tile", "entity": entry["entity_id"],
                    "name": entry["name"],
                    "tap_action": {"action": "more-info"},
                })
        return cards

    def view(path: str, name: str, entries: list[dict[str, Any]]) -> dict[str, Any]:
        return {
            "type": "sections", "title": name, "path": path,
            "subview": path != "home", "back_path": "home",
            "max_columns": 2, "sections": [{"type": "grid", "cards": [
                {"type": "heading", "heading": name}, *tiles(entries),
            ]}],
        }

    links: list[dict[str, Any]] = []
    views: list[dict[str, Any]] = []
    for area in areas:
        area_id = str(area.get("id") or "")
        entries = [e for e in permitted if e["area_id"] == area_id]
        if not entries:
            continue
        path = str(area.get("path") or "")
        if not path:
            continue
        views.append(view(path, str(area.get("name") or area_id), entries))
        links.append({
            "type": "button", "name": area.get("name") or area_id,
            "icon": "mdi:home-outline",
            "tap_action": {
                "action": "navigate", "navigation_path": "/cl-control/" + path,
            },
        })

    for module in SYSTEMS:
        if module not in safe and module != "commands":
            continue
        entries = [e for e in permitted if e["module"] == module]
        if not entries:
            continue
        data = systems.get(module) or {}
        path = str(data.get("path") or module)
        views.append(view(path, str(data.get("label") or module), entries))
        links.append({
            "type": "button", "name": data.get("label") or module.title(),
            "icon": data.get("icon") or "mdi:view-grid-outline",
            "tap_action": {
                "action": "navigate", "navigation_path": "/cl-control/" + path,
            },
        })

    # The energy panel is a whole-site aggregate. An area grant alone is
    # never enough to expose it. It is not safe to filter by room.
    if "energy" in selected_systems:
        for original_view in config.get("views") or []:
            if original_view.get("path") == "energy":
                views.append(deepcopy(original_view))
                links.append({
                    "type": "button", "name": "Energia", "icon": "mdi:flash",
                    "tap_action": {"action": "navigate",
                                   "navigation_path": "/cl-control/energy"},
                })
                break

    if not have_any or not links:
        home_cards = [
            {"type": "heading", "heading": "Nessun accesso CL Control",
             "icon": "mdi:lock-outline"},
            {"type": "markdown",
             "content": "Contatta l'installatore per attivare aree o sistemi."},
        ]
    else:
        home_cards = [
            {"type": "heading", "heading": "CL Control · Il tuo accesso"},
            *links,
        ]
    home = {
        "type": "sections", "title": "Home", "path": "home",
        "max_columns": 2,
        "sections": [{"type": "grid", "cards": home_cards}],
    }
    # Do not expose the cached model, other users, hidden entities, or diagnostics.
    return {
        "schema_version": payload.get("schema_version", 1),
        "revision": payload.get("revision"),
        "config": {"title": config.get("title", "CL Control"), "views": [home, *views]},
        "model": {"version": model.get("version")},
        "diagnostics": {},
    }
