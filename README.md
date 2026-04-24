# Maidenhead Boundary Stones Map

Static interactive map of Maidenhead's known borough boundary stones, built from published OS grid references and history notes.

Serve the folder over local HTTP before opening the page:

```sh
python3 -m http.server 8001
```

Then open `http://127.0.0.1:8001/index.html`. The page uses Leaflet and OpenStreetMap tiles from public CDNs, so the map layer needs an internet connection. Opening the HTML directly with `file://` can cause OpenStreetMap to block tiles because no HTTP referrer is sent.

Primary source data:

- Maidenhead in Pictures, "Complete Guide to Maidenhead Boundary Stone Locations"
- Maidenhead in Pictures, "History of Maidenhead Boundary Stones"
- Maidenhead Rotary Club, "Boundary Walk"
- Maidenhead Bridge Rotary Club, "Interactive info board tells Boundary Walk story"
