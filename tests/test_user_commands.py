"""Single-command grants must not imply global access to physical controls."""
from __future__ import annotations

import unittest
from custom_components.cl_control.user_access import (
    normalize_user_access, user_scope, restricted_dashboard,
    MAX_COMMAND_ENTITIES,
)
from custom_components.cl_control.dashboard_native import build_dashboard_model, build_native_lovelace


def sample_payload():
    def entity(eid, name, area):
        return {"entity_id": eid, "name": name,
                "area_id": area, "domain": eid.split(".", 1)[0]}
    return {
        "schema_version": 1, "revision": 18,
        "diagnostics": {"password": "do_not_disclose"},
        "model": {
            "version": "3.5.3-beta.51",
            "areas": [
                {"id": "street", "name": "Strada", "path": "area-street"},
                {"id": "upstairs", "name": "Piano", "path": "area-upstairs"},
            ],
            "modules": {
                "commands": {"label": "Comandi", "icon": "mdi:gesture-tap-button",
                             "path": "commands", "entities": [
                                 entity("input_button.apertura_scala", "Apertura Scala", "street"),
                                 entity("button.apri_cancello", "Apri Cancello", "street"),
                                 entity("input_button.nascosto", "Nascosto", "upstairs"),
                             ]},
                "lights": {"label": "Luci", "icon": "mdi:lightbulb",
                           "path": "lights", "entities": [
                               entity("light.street", "Strada", "street"),
                           ]},
            },
        },
        "config": {"title": "CL Control", "views": [
            {"path": "home", "sections": [{"cards": [
                {"type": "secret", "value": "do_not_disclose"}]}]},
        ]},
    }


class UserCommandAccessTests(unittest.TestCase):
    def test_real_model_indexes_area_only_buttons_without_public_module_view(self):
        model = build_dashboard_model(
            registry_entities=[
                {"entity_id": "input_button.apertura_scala",
                 "domain": "input_button", "name": "Apertura Scala",
                 "area_id": "street"},
                {"entity_id": "button.apri_cancello",
                 "domain": "button", "name": "Cancello",
                 "area_id": "street"},
                {"entity_id": "button.hidden",
                 "domain": "button", "name": "Nascosto",
                 "area_id": "street", "disabled": True},
            ],
            areas=[{"id": "street", "name": "Strada"}],
            runtime={}, site={}, branding={}, version="test", revision=1,
        )
        self.assertEqual(
            {entity["entity_id"] for entity in model["modules"]["commands"]["entities"]},
            {"input_button.apertura_scala", "button.apri_cancello"},
        )
        self.assertEqual(model["modules"]["commands"]["count"], 2)
        admin_views = {view["path"] for view in build_native_lovelace(model)["views"]}
        self.assertNotIn("commands", admin_views)
        self.assertIn("area-street", admin_views)

    def test_selected_button_only_is_visible_and_confirmed(self):
        scope = {"areas": [], "systems": [],
                 "command_entities": ["input_button.apertura_scala"]}
        result = restricted_dashboard(sample_payload(), scope)
        self.assertIn("input_button.apertura_scala", str(result))
        self.assertNotIn("button.apri_cancello", str(result))
        self.assertNotIn("light.street", str(result))
        self.assertNotIn("do_not_disclose", str(result))
        self.assertEqual([x["path"] for x in result["config"]["views"]],
                         ["home", "area-street", "commands"])
        area_cards = [card for section in result["config"]["views"][1]["sections"]
                      for outer in section["cards"] for card in [outer]+[item for group in outer.get("groups",[]) for item in group["entities"]]]
        command_card = next(x for x in area_cards if x.get("entity"))
        self.assertEqual(command_card["type"], "custom:cl-control-command-glass-card")
        self.assertTrue(command_card["require_confirmation"])
        self.assertTrue(command_card["use_user_manager_ws"])

    def test_area_does_not_grant_special_commands(self):
        result = restricted_dashboard(sample_payload(), {
            "areas": ["street"], "systems": [], "command_entities": [],
        })
        self.assertNotIn("input_button.apertura_scala", str(result))
        self.assertNotIn("button.apri_cancello", str(result))
        self.assertIn("light.street", str(result))

    def test_commands_module_does_not_grant_all_commands(self):
        result = restricted_dashboard(sample_payload(), {
            "areas": [], "systems": ["commands"], "command_entities": [],
        })
        self.assertEqual([x["path"] for x in result["config"]["views"]], ["home"])
        self.assertNotIn("button.apri_cancello", str(result))

    def test_selected_button_does_not_grant_other_button(self):
        source = sample_payload()
        scope = {"areas": ["upstairs"], "systems": ["lights"],
                 "command_entities": ["button.apri_cancello"]}
        result = restricted_dashboard(source, scope)
        self.assertIn("button.apri_cancello", str(result))
        self.assertNotIn("input_button.apertura_scala", str(result))
        self.assertNotIn("input_button.nascosto", str(result))

    def test_unknown_button_is_never_projected(self):
        scope = {"areas": [], "systems": [], "command_entities": ["button.non_esiste"]}
        result = restricted_dashboard(sample_payload(), scope)
        self.assertNotIn("button.non_esiste", str(result))
        self.assertEqual([x["path"] for x in result["config"]["views"]], ["home"])

    def test_normalization_accepts_only_button_and_input_button(self):
        entries = [
            "input_button.apertura_scala", "button.apri_cancello",
            "light.street", "script.apri", "button.apri_cancello", "button.",
            3, "", "button." + "a" * 256,
        ]
        p = normalize_user_access({"enabled": True, "profiles": {
            "u": {"areas": [], "systems": [], "command_entities": entries},
        }})
        self.assertEqual(p["profiles"]["u"]["command_entities"], [
            "input_button.apertura_scala", "button.apri_cancello",
        ])

    def test_normalization_limits_button_count(self):
        names = [f"button.test_{i}" for i in range(MAX_COMMAND_ENTITIES + 10)]
        p = normalize_user_access({"profiles": {
            "u": {"command_entities": names},
        }})
        self.assertEqual(len(p["profiles"]["u"]["command_entities"]), MAX_COMMAND_ENTITIES)

    def test_old_profile_migrates_without_new_grants(self):
        p = normalize_user_access({"enabled": True, "profiles": {
            "u": {"areas": ["street"], "systems": ["lights"]},
        }})
        scope = user_scope(p, "u")
        self.assertEqual(scope["command_entities"], [])
        result = restricted_dashboard(sample_payload(), scope)
        self.assertNotIn("input_button.apertura_scala", str(result))


if __name__ == "__main__":
    unittest.main()
