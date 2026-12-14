"""CL Control user manager regression tests: no HA service calls required."""
import unittest
from custom_components.cl_control.user_access import (
    allows, normalize_user_access, restricted_dashboard, user_scope,
)
from custom_components.cl_control.models import migrate_runtime_config, runtime_to_frontend


def payload():
    return {
        "schema_version": 1, "revision": 7,
        "diagnostics": {"private": "do-not-export"},
        "model": {
            "version": "3.5.3-beta.50",
            "areas": [
                {"id": "street", "name": "Strada", "path": "area-street"},
                {"id": "bedroom", "name": "Camera", "path": "area-bedroom"},
            ],
            "modules": {
                "lights": {
                    "label": "Luci", "icon": "mdi:lightbulb", "path": "lights",
                    "count": 2, "entities": [
                        {"entity_id": "light.street", "name": "Luce Strada", "area_id": "street"},
                        {"entity_id": "light.bedroom", "name": "Luce Camera", "area_id": "bedroom"},
                    ],
                },
                "security": {
                    "label": "Sicurezza", "path": "security", "count": 1,
                    "entities": [{"entity_id": "alarm_control_panel.house",
                                  "name": "Allarme", "area_id": "street"}],
                },
            },
        },
        "config": {
            "title": "CL Control",
            "views": [
                {"path": "home", "sections": [{"cards": [{"type": "secret", "pin": 1234}]}]},
                {"path": "energy", "sections": [{"cards": [{"type": "custom:cl-control-energy-card"}]}]},
                {"path": "installer", "sections": [{"cards": [{"type": "installer"}]}]},
                {"path": "security", "sections": [{"cards": [{"type": "security"}]}]},
            ],
        },
    }


class UserAccessTests(unittest.TestCase):
    def test_feature_disabled_by_default(self):
        self.assertIsNone(user_scope({}, "ordinary"))
        self.assertIsNone(user_scope({"enabled": False, "profiles": {}}, "ordinary"))

    def test_unlisted_user_fails_closed_when_enabled(self):
        self.assertEqual(user_scope({"enabled": True, "profiles": {}}, "ordinary"),
                         {"areas": [], "systems": [], "command_entities": []})
        limited = restricted_dashboard(payload(), {"areas": [], "systems": [], "command_entities": []})
        self.assertEqual([v["path"] for v in limited["config"]["views"]], ["home"])
        self.assertNotIn("do-not-export", str(limited))

    def test_admin_remains_unrestricted(self):
        source = payload()
        policy = {"enabled": True, "profiles": {}}
        self.assertIsNone(user_scope(policy, "admin", is_admin=True))
        self.assertEqual(restricted_dashboard(source, None), source)

    def test_area_and_system_intersection(self):
        scope = {"areas": ["street"], "systems": ["lights"]}
        restricted = restricted_dashboard(payload(), scope)
        self.assertEqual([v["path"] for v in restricted["config"]["views"]],
                         ["home", "area-street", "lights"])
        raw = str(restricted)
        self.assertIn("light.street", raw)
        self.assertNotIn("light.bedroom", raw)
        self.assertNotIn("alarm_control_panel", raw)
        self.assertNotIn("installer", raw)
        self.assertNotIn("do-not-export", raw)

    def test_area_only_and_system_only(self):
        self.assertTrue(allows({"areas":["street"], "systems":[]}, "lights", "street"))
        self.assertFalse(allows({"areas":["street"], "systems":[]}, "lights", "bedroom"))
        self.assertTrue(allows({"areas":[], "systems":["lights"]}, "lights", "bedroom"))
        self.assertFalse(allows({"areas":[], "systems":["lights"]}, "climate", "bedroom"))

    def test_sensitive_systems_denied_even_by_area(self):
        scope = {"areas":["street"], "systems":[]}
        for module in ("security", "locks", "sirens", "commands"):
            self.assertFalse(allows(scope, module, "street"))
        raw = str(restricted_dashboard(payload(), {"areas":["street"], "systems":["security"]}))
        self.assertNotIn("alarm_control_panel", raw)

    def test_energy_requires_global_explicit_grant(self):
        source = payload()
        self.assertIn("energy", [v["path"] for v in restricted_dashboard(
            source, {"areas":["street"], "systems":["energy"]})["config"]["views"]])
        self.assertIn("energy", [v["path"] for v in restricted_dashboard(
            source, {"areas":[], "systems":["energy"]})["config"]["views"]])

    def test_runtime_keeps_profiles_backend_only(self):
        source = migrate_runtime_config({})
        source["user_access"] = {"enabled": True, "profiles": {
            "uid": {"areas":["street"], "systems":["lights"]}
        }}
        normalized = migrate_runtime_config(source)
        self.assertTrue(normalized["user_access"]["enabled"])
        self.assertNotIn("user_access", runtime_to_frontend(source))
        self.assertIn("user_access", normalized)

    def test_normalization_rejects_bad_fields(self):
        normalized = normalize_user_access({"enabled":"yes", "profiles":{
            "id":{"areas":["street", "street", 99],
                  "systems":["lights", "foobar", "security"]},
        }})
        self.assertFalse(normalized["enabled"])
        self.assertEqual(normalized["profiles"]["id"]["areas"], ["street"])
        self.assertEqual(normalized["profiles"]["id"]["systems"], ["lights", "security"])


if __name__ == "__main__":
    unittest.main()
