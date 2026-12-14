"""CL Control user manager regression tests (no Home Assistant services called)."""
from __future__ import annotations

from copy import deepcopy
import unittest

from custom_components.cl_control.user_access import (
    allows, normalize_user_access, restricted_dashboard, user_scope,
)
from custom_components.cl_control.models import migrate_runtime_config, runtime_to_frontend


def payload():
    def e(entity_id, module, area_id):
        return {"entity_id": entity_id, "name": entity_id,
                "module": module, "area_id": area_id}
    return {
        "schema_version": 1, "revision": 8,
        "diagnostics": {"private_secret": "DO_NOT_LEAK"},
        "model": {
            "version": "3.5.3-beta.50",
            "areas": [
                {"id": "street", "name": "Strada", "path": "area-street"},
                {"id": "bedroom", "name": "Camera", "path": "area-bedroom"},
            ],
            "modules": {
                "lights": {"label": "Luci", "icon": "mdi:lightbulb", "path": "lights",
                           "entities": [
                               e("light.street", "lights", "street"),
                               e("light.bedroom", "lights", "bedroom"),
                           ]},
                "covers": {"label": "Aperture", "icon": "mdi:window-shutter",
                           "path": "covers",
                           "entities": [e("cover.street", "covers", "street")]},
                "security": {"label": "Sicurezza", "path": "security",
                             "entities": [e("alarm_control_panel.house",
                                             "security", "bedroom")]},
            },
        },
        "config": {
            "title": "CL Control",
            "views": [
                {"path": "home", "sections": [{"cards": [
                    {"type": "markdown", "content": "DO_NOT_LEAK"}]}]},
                {"path": "energy", "sections": [{"cards": [
                    {"type": "custom:cl-control-energy-card", "settings": {}}]}]},
            ],
        },
    }


class UserAccessTests(unittest.TestCase):
    def test_inactive_policy_does_not_change_dashboard(self):
        raw = payload()
        policy = {"enabled": False, "profiles": {"guest": {"areas": [], "systems": [], "command_entities": []}}}
        self.assertIsNone(user_scope(policy, "guest"))
        self.assertEqual(restricted_dashboard(raw, user_scope(policy, "guest")), raw)

    def test_admin_never_restricted(self):
        policy = {"enabled": True, "profiles": {}}
        self.assertIsNone(user_scope(policy, "admin", is_admin=True))
        self.assertEqual(restricted_dashboard(payload(), None), payload())

    def test_unconfigured_and_empty_profiles_fail_closed(self):
        policy = {"enabled": True, "profiles": {}}
        self.assertEqual(user_scope(policy, "guest"), {"areas": [], "systems": [], "command_entities": []})
        limited = restricted_dashboard(payload(), user_scope(policy, "guest"))
        self.assertEqual([v["path"] for v in limited["config"]["views"]], ["home"])
        self.assertNotIn("DO_NOT_LEAK", str(limited))
        self.assertNotIn("light.street", str(limited))
        self.assertNotIn("alarm_control_panel", str(limited))

    def test_single_area_shows_only_ordinary_entities_inside_that_area(self):
        raw = payload()
        before = deepcopy(raw)
        output = restricted_dashboard(raw, {"areas": ["street"], "systems": []})
        display = str(output)
        self.assertIn("light.street", display)
        self.assertIn("cover.street", display)
        self.assertNotIn("light.bedroom", display)
        self.assertNotIn("alarm_control_panel.house", display)
        self.assertNotIn("DO_NOT_LEAK", display)
        self.assertEqual(raw, before)

    def test_area_plus_system_is_intersection(self):
        output = restricted_dashboard(
            payload(), {"areas": ["street"], "systems": ["lights"]}
        )
        self.assertIn("light.street", str(output))
        self.assertNotIn("cover.street", str(output))
        self.assertNotIn("light.bedroom", str(output))

    def test_system_only_all_areas(self):
        output = restricted_dashboard(
            payload(), {"areas": [], "systems": ["lights"]}
        )
        self.assertIn("light.street", str(output))
        self.assertIn("light.bedroom", str(output))
        self.assertNotIn("cover.street", str(output))

    def test_explicit_energy_with_area_is_global_opt_in(self):
        output = restricted_dashboard(
            payload(), {"areas": ["street"], "systems": ["lights", "energy"]}
        )
        self.assertIn("light.street", str(output))
        self.assertIn("'path': 'energy'", str(output))
        self.assertNotIn("light.bedroom", str(output))

    def test_security_and_lock_domains_not_released_in_first_beta(self):
        output = restricted_dashboard(
            payload(), {"areas": [], "systems": ["security", "locks"]}
        )
        self.assertNotIn("alarm_control_panel.house", str(output))
        self.assertEqual(len(output["config"]["views"]), 1)

    def test_policy_normalization_filters_invalid_values(self):
        value = normalize_user_access({
            "enabled": True, "profiles": {"user-1": {
                "areas": ["street", "street", 42, ""],
                "systems": ["lights", "security", "dangerous_module", "lights"],
            }}}
        )
        self.assertTrue(value["enabled"])
        self.assertEqual(value["profiles"]["user-1"]["areas"], ["street"])
        self.assertEqual(value["profiles"]["user-1"]["systems"], ["lights", "security"])

    def test_user_access_stored_backend_only(self):
        runtime = migrate_runtime_config({"schema_version": 2,
            "customer_ui": {"favorites": ["light.street"]},
            "user_access": {"enabled": True, "profiles": {
                "guest": {"areas": ["street"], "systems": ["lights"]}
            }},
        })
        self.assertIn("user_access", runtime)
        self.assertNotIn("user_access", runtime_to_frontend(runtime))
        self.assertTrue(runtime["user_access"]["enabled"])

    def test_sensitive_scope_needs_explicit_system(self):
        self.assertFalse(allows({"areas": ["street"], "systems": []},
                                "security", "street"))
        self.assertFalse(allows({"areas": ["street"], "systems": ["security"]},
                                "security", "bedroom"))
        self.assertTrue(allows({"areas": ["street"], "systems": ["security"]},
                               "security", "street"))


if __name__ == "__main__":
    unittest.main()
