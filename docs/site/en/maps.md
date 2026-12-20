---
title: Geo
description: Draw situation maps and download them as pictures
section: tools
order: 3
icon: map
app: /geo
---

With the map tool you mark places, measure distances and areas and download the map as a finished picture in the style of the MilitärNews channels. It also has tools for geolocating photos.

## Creating a situation map

1. Open [Geo](/geo).
2. In the sidebar, choose the built-in **Leaflet** map.
3. Tap **Marker**, then tap the map to place a point.
4. Give the point a headline and a colour in the dialog.
5. Show the legend with **Legend**.
6. Tap **Export PNG** to download the map as a picture.

Then send the picture with your post like any other photo.

> [!NOTE]
> Your points are saved in your browser. You will not see them on another device.

## Checking points off

While searching for a location you can mark points as **checked**. **Unchecked** shows only the points still open.

## Measuring

**Measurement** measures distances and areas right on the map.

## Geolocation

The tools under **Geolocalize** help you find where a photo was taken:

- **Infrastructure search:** find buildings and facilities in an area.
- **Sun and shadows:** work out matching times from an object's height, its shadow length and the date.
- **Picture overlay:** lay a photo semi-transparently over the map.
- **Street View and 3D view:** check the place from ground level.

## AI geolocation

The **AI** tab of the geolocation panel reads a frame of footage - a photo or a single frame of a video - and suggests where it could have been taken.

1. Link a key of an AI provider in your [profile](/profile): OpenRouter, Anthropic, Google AI Studio or OpenAI. The key is stored encrypted on the server, is never shown again, and only your own analyses use it.
2. Open [Geo](/geo) and choose **AI geolocate** in the sidebar, or the **AI** tab of the panel.
3. Pick an image or a video, scrub to the frame you want and press **Use this frame**.
4. Optionally add known context - the event, a claimed region, the date.
5. Press **Geolocate with AI**.

The answer lists candidate places with coordinates and confidence, the clues they rest on (signs, architecture, terrain, vehicles, text in the frame), an estimate of the time of day, and next checks. **Show on map** drops a candidate onto the map; **Copy report** copies a proof block with coordinates, evidence and caveats.

The model is a starting point, not proof: it can be confidently wrong. Verify every coordinate against the imagery before you publish it.

## More maps and data sources

- The sidebar switches to embedded situation maps from other providers, such as Deepstatemap or OpenInfraMap, grouped by topics like troop positions, events and infrastructure.
- **Add Map** embeds another map by its URL.
- **Layers** adds extra data on top of the built-in map, such as fire detections from satellite data or vessel positions.
