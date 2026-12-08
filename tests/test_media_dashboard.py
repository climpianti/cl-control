"""Regression tests for multimedia in native CL Control dashboards."""
import unittest

from custom_components.cl_control.dashboard_native import (
    build_dashboard_model, build_native_lovelace,
)
from custom_components.cl_control.summary import format_summary, is_active_state


def system_cards(view):
    return [child for section in view["sections"] for card in section["cards"]
            for child in ([card] + [entity for group in card.get("groups", [])
                                       for entity in group.get("entities", [])])]


class MultimediaDashboardTests(unittest.TestCase):
    def model(self, entities=None, runtime=None):
        return build_dashboard_model(
            registry_entities=entities if entities is not None else [
                {"entity_id": "media_player.tv", "domain": "media_player",
                 "area_id": "living", "name": "TV soggiorno"},
            ],
            areas=[{"id": "living", "name": "Soggiorno"}],
            runtime=runtime or {}, site={}, branding={}, version="test", revision=1,
        )

    def test_media_only_area_and_system_are_generated(self):
        model = self.model()
        self.assertEqual(model["modules"]["media"]["count"], 1)
        self.assertEqual(model["areas"][0]["entities"]["media"][0]["entity_id"], "media_player.tv")
        config = build_native_lovelace(model)
        views = {view["path"]: view for view in config["views"]}
        for path in ("area-living", "media"):
            cards = system_cards(views[path])
            self.assertTrue(any(c.get("type") == "custom:cl-control-media-card" and c["entity"] == "media_player.tv" for c in cards))

    def test_no_empty_media_view_without_players(self):
        config = build_native_lovelace(self.model(entities=[]))
        self.assertNotIn("media", [v["path"] for v in config["views"]])

    def test_unassigned_player_remains_in_system(self):
        model = self.model(entities=[{"entity_id": "media_player.speaker"}])
        self.assertEqual(model["areas"], [])
        config = build_native_lovelace(model)
        media = next(v for v in config["views"] if v["path"] == "media")
        self.assertTrue(any(c.get("entity") == "media_player.speaker" for c in system_cards(media)))

    def test_visibility_and_order_are_respected(self):
        players = [{"entity_id": "media_player." + suffix, "area_id": "living"} for suffix in ("a", "b", "hidden", "disabled")]
        players[-1]["disabled"] = True
        model = self.model(players, {"entity_visibility": {"media_player.hidden": False}, "entity_order": ["media_player.b", "media_player.a"]})
        self.assertEqual([p["entity_id"] for p in model["areas"][0]["entities"]["media"]], ["media_player.b", "media_player.a"])

    def test_favorite_player_uses_media_card(self):
        model = self.model(runtime={"favorites": ["media_player.tv"]})
        home = build_native_lovelace(model)["views"][0]
        self.assertTrue(any(c.get("type") == "custom:cl-control-home-favorites-card" for s in home["sections"] for c in s["cards"]))
        self.assertIn("media_player.tv", [e["entity_id"] for e in model["favorites"]])

    def test_no_service_payloads_in_generated_media_config(self):
        model = self.model()
        media = next(v for v in build_native_lovelace(model)["views"] if v["path"] == "media")
        # This checks the generator contract, not the custom card's execution.
        card = next(c for c in system_cards(media) if c.get("type") == "custom:cl-control-media-card")
        self.assertEqual(set(card), {"type", "entity", "name"})

    def test_lg_remote_only_for_registered_webostv_platform(self):
        for platform in ("webostv", "sonos"):
            config = build_native_lovelace(self.model(entities=[{
                "entity_id": "media_player.tv", "platform": platform,
            }]))
            media = next(v for v in config["views"] if v["path"] == "media")
            card = next(c for c in system_cards(media) if c.get("entity") == "media_player.tv")
            self.assertEqual(card.get("remote_type"), "webostv" if platform == "webostv" else None)

    def test_configured_remote_propagates_to_area_and_system(self):
        model = self.model(runtime={'media_remotes': {'media_player.tv': {'remote_entity': 'remote.living', 'remote_commands': {'ENTER': 'KEY_OK'}}}})
        config = build_native_lovelace(model)
        for path in ('area-living', 'media'):
            view = next(v for v in config['views'] if v['path'] == path)
            card = next(c for c in system_cards(view) if c.get('entity') == 'media_player.tv')
            self.assertEqual(card['remote_entity'], 'remote.living')
            self.assertEqual(card['remote_commands']['ENTER'], 'KEY_OK')

    def test_auto_pair_same_device_only(self):
        model = self.model(entities=[
            {'entity_id':'media_player.tv','platform':'androidtv','device_id':'device-1','area_id':'living'},
            {'entity_id':'remote.tv','device_id':'device-1'},
            {'entity_id':'remote.other','device_id':'device-2'},
        ])
        card = next(c for c in system_cards(next(v for v in build_native_lovelace(model)['views'] if v['path']=='media')) if c.get('entity')=='media_player.tv')
        self.assertEqual(card['remote_entity'],'remote.tv')
        self.assertEqual(card['remote_platform'],'')

    def test_remote_profile_matches_registry_platform_and_manual_override(self):
        entities = [
            {'entity_id':'media_player.tv','platform':'androidtv','device_id':'device-1','area_id':'living'},
            {'entity_id':'remote.tv','platform':'androidtv','device_id':'device-1'},
            {'entity_id':'remote.other','platform':'samsungtv','device_id':'device-2'},
        ]
        model = self.model(entities=entities)
        media = next(v for v in build_native_lovelace(model)['views'] if v['path']=='media')
        card = next(c for c in system_cards(media) if c.get('entity')=='media_player.tv')
        self.assertEqual(card['remote_entity'], 'remote.tv')
        self.assertEqual(card['remote_platform'], 'androidtv')
        override = self.model(entities=entities, runtime={'media_remotes': {
            'media_player.tv': {'remote_entity':'remote.other', 'remote_commands': {'ENTER':'CUSTOM_OK'}}
        }})
        media = next(v for v in build_native_lovelace(override)['views'] if v['path']=='media')
        card = next(c for c in system_cards(media) if c.get('entity')=='media_player.tv')
        self.assertEqual(card['remote_entity'], 'remote.other')
        self.assertEqual(card['remote_platform'], 'samsungtv')
        self.assertEqual(card['remote_commands']['ENTER'], 'CUSTOM_OK')

    def test_no_auto_pair_for_other_media_platform(self):
        entities = [
            {'entity_id':'media_player.tv','platform':'sonos','device_id':'device-1','area_id':'living'},
            {'entity_id':'remote.tv','platform':'androidtv','device_id':'device-1'},
        ]
        media = next(v for v in build_native_lovelace(self.model(entities=entities))['views'] if v['path']=='media')
        card = next(c for c in system_cards(media) if c.get('entity')=='media_player.tv')
        self.assertNotIn('remote_entity', card)

    def test_vidaa_pairs_only_its_own_remote_in_media_and_room(self):
        entities = [
            {"entity_id": "media_player.tv", "platform": "vidaa",
             "device_id": "tv-device", "area_id": "living"},
            {"entity_id": "remote.tv_vidaa", "platform": "vidaa", "device_id": "tv-device"},
            {"entity_id": "remote.tv_other", "platform": "androidtv_remote", "device_id": "tv-device"},
            {"entity_id": "remote.other_vidaa", "platform": "vidaa", "device_id": "other-device"},
        ]
        for disabled in (False, True):
            entities[1]["disabled"] = disabled
            config = build_native_lovelace(self.model(entities=entities))
            for view in (v for v in config["views"] if v["path"] in ("area-living", "media")):
                with self.subTest(disabled=disabled, view=view["path"]):
                    card = next(c for c in system_cards(view) if c.get("entity") == "media_player.tv")
                    if disabled:
                        self.assertNotIn("remote_entity", card)
                    else:
                        self.assertEqual(card["remote_entity"], "remote.tv_vidaa")
                        self.assertEqual(card["remote_platform"], "vidaa")

    def test_ambiguous_remote_is_not_paired(self):
        model = self.model(entities=[
            {'entity_id':'media_player.tv','platform':'samsungtv','device_id':'device-1','area_id':'living'},
            {'entity_id':'remote.one','device_id':'device-1'},
            {'entity_id':'remote.two','device_id':'device-1'},
        ])
        card = next(c for c in system_cards(next(v for v in build_native_lovelace(model)['views'] if v['path']=='media')) if c.get('entity')=='media_player.tv')
        self.assertNotIn('remote_entity',card)

    def test_playing_and_availability_summary(self):
        for state in ("playing", "buffering"):
            self.assertTrue(is_active_state("media", state))
        for state in ("off", "idle", "paused", "standby", "unknown", "unavailable"):
            self.assertFalse(is_active_state("media", state))
        self.assertEqual(format_summary("media", 0, 2, 2), "Non disponibili")
        self.assertEqual(format_summary("media", 1, 2, 1), "1 in riproduzione · 1 non disponibili")
