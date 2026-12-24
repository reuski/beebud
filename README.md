# Beebud

A weather HUD for a fixed apiary. Beebud turns Open-Meteo forecasts into bee flight conditions, eight days of hive inspection windows, and alerts for rain, wind, and cold.

Run `nix develop` for Node.js and npm. Copy `.env.example` to `.env`, set `APIARY_LAT` and `APIARY_LON`, then run `npm ci` and `npm run dev`. No API key required.

For production, run `npm run build` and `npm start` with both coordinates set in the server environment.
