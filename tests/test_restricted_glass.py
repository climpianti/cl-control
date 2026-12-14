"""Restricted profiles reuse CL UI without exporting unrelated entity IDs."""
import unittest
from custom_components.cl_control.user_access import restricted_dashboard

def cards(node):
    if isinstance(node, dict):
        if "type" in node:
            yield node
        for value in node.values():
            yield from cards(value)
    elif isinstance(node, list):
        for value in node:
            yield from cards(value)

class RestrictedGlassTests(unittest.TestCase):
    def test_scoped_glass_without_auxiliary_entities(self):
        def entity(eid, room="a", **extra):
            return {"entity_id": eid, "name": eid, "area_id": room, **extra}
        entries = {
            "lights": [entity("light.allowed", power_entity="sensor.private_power"),
                       entity("light.denied", "b")],
            "covers": [entity("cover.allowed")],
            "climate": [entity("climate.allowed")],
            "media": [entity("media_player.allowed", remote_entity="remote.private",
                             alexa_entities=[{"entity":"switch.private"}])],
            "switches": [entity("switch.allowed")],
            "cameras": [entity("camera.allowed")],
            "commands": [entity("button.allowed"), entity("button.denied")],
        }
        payload = {"model": {"version":"test", "branding":{"brand_name":"CL Control"},
                             "site":{"site_name":"Demo"},
                             "areas":[{"id":"a","name":"Area A","path":"area-a",
                                       "floor_id":"ground","floor_name":"Piano terra",
                                       "telemetry":{"temperature":[{"entity_id":"sensor.private_temp"}]}},
                                      {"id":"b","name":"Area B","path":"area-b"}],
                             "modules":{k:{"entities":v} for k,v in entries.items()}},
                   "config":{"views":[{"path":"installer","secret":"private_installer"}]}}
        result = restricted_dashboard(payload, {"areas":["a"],"systems":[],
                                                "command_entities":["button.allowed"]})
        all_cards = list(cards(result))
        types = {c["type"] for c in all_cards}
        for kind in ("header-card","welcome-card","system-card","area-pro-card",
                     "entity-search-card","light-memories-card","cover-card",
                     "climate-glass-card","media-card","switch-glass-card",
                     "command-glass-card","home-surface"):
            self.assertIn("custom:cl-control-"+kind,types)
        for hidden in ("light.denied","button.denied","sensor.private_power",
                       "sensor.private_temp","remote.private","switch.private",
                       "private_installer","area-b"):
            self.assertNotIn(hidden,str(result))
        for card in all_cards:
            if card["type"] == "custom:cl-control-command-glass-card":
                self.assertTrue(card["require_confirmation"])
                self.assertTrue(card["use_user_manager_ws"])
            if card["type"] == "custom:cl-control-light-memories-card":
                self.assertTrue(card["restricted_profile"])
        self.assertEqual(result["config"]["views"][0]["max_columns"],3)

if __name__ == "__main__":
    unittest.main()
