"""CL Control dashboard personalization for Home Assistant users.

Important: This policy limits the CL Control dashboard and its own APIs. It does
NOT restrict Home Assistant's native state, service or WebSocket permissions.
"""
from __future__ import annotations

from copy import deepcopy
from typing import Any

SYSTEMS = ("lights", "covers", "climate", "media", "cameras", "energy", "security")
MAX_PROFILES = 100
MAX_AREAS = 80


def normalize_user_access(raw: Any) -> dict[str, Any]:
    """Bound and normalize stored profiles; invalid fields fail closed."""
    raw = raw if isinstance(raw, dict) else {}
    stored = raw.get("profiles")
    profiles: dict[str, dict[str, list[str]]] = {}
    if isinstance(stored, dict):
        for user_id, item in list(stored.items())[:MAX_PROFILES]:
            if not isinstance(user_id, str) or not 1 <= len(user_id) <= 128:
                continue
            if not isinstance(item, dict):
                continue
            areas = item.get("areas", [])
            systems = item.get("systems", [])
            profiles[user_id] = {
                "areas": list(dict.fromkeys(
                    value for value in (areas if isinstance(areas, list) else [])
                    if isinstance(value, str) and 1 <= len(value) <= 128
                ))[:MAX_AREAS],
                "systems": [
                    module for module in SYSTEMS
                    if module in (systems if isinstance(systems, list) else [])
                ],
            }
    return {"enabled": raw.get("enabled") is True, "profiles": profiles}


def has_system_access(policy: Any, user_id: str, module: str, *, is_admin: bool = False) -> bool:
    """Check only CL-Control-owned system actions (not native HA permissions)."""
    if is_admin:
        return True
    policy = normalize_user_access(policy)
    if not policy["enabled"]:
        return True
    profile = policy["profiles"].get(user_id)
    return bool(profile and module in profile["systems"])


def filter_dashboard_payload(payload: dict[str, Any], policy: Any,
                             user_id: str, *, is_admin: bool = False) -> dict[str, Any]:
    """Construct a per-user dashboard response, never mutating cached data."""
    policy = normalize_user_access(policy)
    if is_admin or not policy["enabled"]:
        return deepcopy(payload)
    original_model = payload.get("model") or {}
    original_config = payload.get("config") or {}
    profile = policy["profiles"].get(user_id, {"areas": [], "systems": []})
    allowed_area_ids = set(profile["areas"])
    allowed_system_ids = set(profile["systems"])

    areas = [
        item for item in original_model.get("areas", [])
        if item.get("id") in allowed_area_ids
    ]
    system_modules = original_model.get("modules") or {}
    allowed_modules = [
        (module, system_modules[module]) for module in SYSTEMS
        if module in allowed_system_ids and module in system_modules
        and system_modules[module].get("count")
    ]
    area_paths = {str(item.get("path")) for item in areas}
    system_paths = {
        str(item.get("path")) for _, item in allowed_modules if item.get("path")
    }
    if "lights" in allowed_system_ids:
        system_paths.add("light-scenes")

    links: list[dict[str, Any]] = []
    for area in areas:
        links.append({
            "type": "button",
            "name": area.get("name") or area.get("id"),
            "icon": area.get("icon") or "mdi:home-outline",
            "tap_action": {
                "action": "navigate",
                "navigation_path": "/cl-control/" + str(area["path"]),
            },
        })
    for module, data in allowed_modules:
        links.append({
            "type": "button",
            "name": data.get("label") or module.title(),
            "icon": data.get("icon") or "mdi:view-grid-outline",
            "tap_action": {
                "action": "navigate",
                "navigation_path": "/cl-control/" + str(data["path"]),
            },
        })

    home = {
        "type": "sections", "title": "Home", "path": "home",
        "icon": "mdi:home", "max_columns": 2,
        "sections": [{
            "type": "grid",
            "cards": [
                {"type": "heading", "heading": "CL Control · Il tuo accesso",
                 "icon": "mdi:account-check-outline"},
                *links,
            ] if links else [
                {"type": "heading", "heading": "Nessun accesso CL Control",
                 "icon": "mdi:lock-outline"},
                {"type": "markdown", "content":
                 "Contatta l'installatore per attivare aree o sistemi."},
            ],
        }],
    }
    selected_views = [home]
    for view in original_config.get("views", []):
        path = str(view.get("path") or "")
        if path not in area_paths and path not in system_paths:
            continue
        view_copy = deepcopy(view)
        # An area grant must not implicitly grant alarm controls. To use
        # Security, the installer must assign the full security system.
        if path in area_paths and "security" not in allowed_system_ids:
            view_copy["sections"] = [
                section for section in view_copy.get("sections", [])
                if not any(
                    card.get("type") == "heading"
                    and card.get("heading") == "Sicurezza"
                    for card in section.get("cards", [])
                )
            ]
        selected_views.append(view_copy)

    # Model/diagnostics from the shared builder contain the entire installation.
    # Return only metadata needed by the restricted dashboard, not hidden entities.
    minimal_model = {
        "version": original_model.get("version"),
        "areas": [{
            "id": area.get("id"), "name": area.get("name"), "path": area.get("path")
        } for area in areas],
        "modules": {
            module: {
                "label": data.get("label"), "path": data.get("path"),
                "count": data.get("count"),
            } for module, data in allowed_modules
        },
    }
    return {
        "schema_version": payload.get("schema_version", 1),
        "revision": payload.get("revision"),
        "config": {"title": original_config.get("title", "CL Control"), "views": selected_views},
        "model": minimal_model,
        "diagnostics": {},
    }
