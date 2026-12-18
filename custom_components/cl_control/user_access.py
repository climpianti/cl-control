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
    from .dashboard_native import (AREA_MODULE_LABELS, _branding_section,
                                  _entity_card, _system_summary_card, _navigation_shortcut, _welcome_section)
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
                "domain": eid.split(".", 1)[0], "icon": entity.get("icon") or "",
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
                "domain": entity_id.split(".", 1)[0], "icon": entity.get("icon") or "",
            })

    # Reuse the original CL renderers, but only with the explicit projection
    # above. Never pass the full entity descriptors (remote, Alexa, sensors,
    # group targets) or native HA area cards that discover other entities.
    branding = model.get("branding") or {}
    site = model.get("site") or {}
    presentation = {
        "branding": {"brand_name": branding.get("brand_name") or "CL Control",
                     "logo_url": branding.get("logo_url") or ""},
        "site": {"site_name": site.get("site_name") or "Impianto"},
    }

    def surface(card):
        if card.get("type") in {"tile", "picture-entity", "shortcut", "button"}:
            return {"type": "custom:cl-control-home-surface", "card": card,
                    "grid_options": {**card.get("grid_options", {}), "rows": "auto"}}
        return card

    def tiles(entries):
        cards = []
        for entry in entries:
            card = _entity_card(entry)
            if entry["module"] == "commands":
                card.update(require_confirmation=True, use_user_manager_ws=True)
            if entry["module"] == "lights":
                card["restricted_profile"] = True
            cards.append(surface(card))
        return cards

    def heading(name):
        return {"type": "heading", "heading": name,
                "grid_options": {"columns": "full", "rows": "auto"}}

    def view(path, name, entries, module=None):
        sections = [_branding_section(presentation, name, column_span=3)]
        groups = []
        if module:
            for area in areas:
                items = [e for e in entries if e["area_id"] == str(area.get("id") or "")]
                if items:
                    groups.append({"name": area.get("name") or area["id"],
                                   "icon": AREA_MODULE_LABELS[module][1],
                                   "module": module, "entities": tiles(items)})
            known = {str(area.get("id") or "") for area in areas}
            other = [e for e in entries if e["area_id"] not in known]
            if other:
                groups.append({"name": "Altri dispositivi",
                               "icon": AREA_MODULE_LABELS[module][1],
                               "module": module, "entities": tiles(other)})
        else:
            for kind in SYSTEMS:
                items = [e for e in entries if e["module"] == kind]
                if items:
                    label, icon = AREA_MODULE_LABELS.get(kind, (name, "mdi:view-grid-outline"))
                    groups.append({"name": label, "icon": icon, "module": kind,
                                   "entities": tiles(items)})
        if groups:
            sections.append({"type": "grid", "column_span": 3, "cards": [{
                "type": "custom:cl-control-entity-search-card", "module": module or "area",
                "groups": groups, "grid_options": {"columns": "full", "rows": "auto"},
            }]})
        return {"type": "sections", "title": name, "path": path,
                "subview": True, "visible": False, "back_path": "home",
                "max_columns": 3, "sections": sections}

    area_links = []
    floor_groups = {}
    system_links = []
    views = []
    for area in areas:
        area_id = str(area.get("id") or "")
        entries = [e for e in permitted if e["area_id"] == area_id]
        if not entries:
            continue
        path = str(area.get("path") or "")
        if not path:
            continue
        name = str(area.get("name") or area_id)
        views.append(view(path, name, entries))
        # Explicit telemetry only: this card does not discover other area entities.
        area_card = {"type": "custom:cl-control-area-pro-card",
                           "area": area_id, "name": name,
                           "icon": area.get("icon") or "mdi:home-outline",
                           "picture": area.get("picture") if area.get("show_picture", True) else "",
                           "navigation_path": path, "telemetry": {},
                           "grid_options": {"columns": 6, "rows": "auto"}}
        floor_id = str(area.get("floor_id") or "")
        floor = floor_groups.setdefault(floor_id, {"name": str(area.get("floor_name") or "Altre aree"),
            "order": area.get("floor_order") or 0, "cards": []})
        floor["cards"].append(area_card)

    for module in SYSTEMS:
        if module not in safe and module != "commands":
            continue
        entries = [e for e in permitted if e["module"] == module]
        if not entries:
            continue
        data = systems.get(module) or {}
        path = str(data.get("path") or module)
        label, icon = AREA_MODULE_LABELS.get(module, (module.title(), "mdi:view-grid-outline"))
        name = str(data.get("label") or label)
        views.append(view(path, name, entries, module))
        if module in {"lights", "covers", "climate", "media", "cameras"}:
            system_links.append(_system_summary_card(presentation, module, {
                "entities": entries, "label": name, "icon": data.get("icon") or icon,
                "path": path}))
        else:
            system_links.append(surface(_navigation_shortcut(name=name, icon=data.get("icon") or icon, path=path)))

    # The energy panel is a whole-site aggregate. An area grant alone is
    # never enough to expose it. It is not safe to filter by room.
    if "energy" in selected_systems:
        for original_view in config.get("views") or []:
            if original_view.get("path") == "energy":
                views.append(deepcopy(original_view))
                system_links.append(surface(_navigation_shortcut(
                    name="Energia", icon="mdi:lightning-bolt", path="energy")))
                break

    for floor_id, floor in sorted(floor_groups.items(), key=lambda pair: (not bool(pair[0]), pair[1]["order"], pair[1]["name"].casefold())):
        if floor_id or len(floor_groups) > 1:
            area_links.append(heading(floor["name"]))
        area_links.extend(floor["cards"])
    home_sections = [_branding_section(presentation, "home", column_span=3)]
    welcome = model.get("welcome") or {}
    presentation["welcome"] = {"mode": welcome.get("mode") or "compact", "secondary_mode": "auto"}
    welcome_section = _welcome_section(presentation, column_span=3)
    if welcome_section is not None and (area_links or system_links):
        home_sections.append(welcome_section)
    if not have_any or not (area_links or system_links):
        home_sections.append({"type": "grid", "column_span": 3, "cards": [
            heading("Nessun accesso CL Control"),
            {"type": "markdown", "content": "Contatta l'installatore per attivare aree o sistemi."},
        ]})
    else:
        groups = {"systems": ("Sistemi", system_links), "areas": ("Aree", area_links)}
        order = list(dict.fromkeys([k for k in model.get("home_section_order", []) if k in groups]
                                  + ["systems", "areas"]))
        for key in order:
            label, cards = groups[key]
            if cards:
                home_sections.append({"type": "grid", "column_span": 3,
                                      "cards": [heading(label), *cards]})
    home = {"type": "sections", "title": "Home", "path": "home",
            "max_columns": 3, "sections": home_sections}
    # Do not expose the cached model, other users, hidden entities, or diagnostics.
    return {
        "schema_version": payload.get("schema_version", 1),
        "revision": payload.get("revision"),
        "config": {"title": config.get("title", "CL Control"), "views": [home, *views]},
        "model": {"version": model.get("version")},
        "diagnostics": {},
    }
