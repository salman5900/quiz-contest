# Better Connect — Treasure Hunt

Static 5-page mobile-first QR treasure hunt experience for **Better Connect**.

## Customizing Your Clues & Links

1. **Swap the 5 clue photos**
   Replace the placeholder files inside `assets/clues/`:
   - `assets/clues/clue-1.png`
   - `assets/clues/clue-2.png`
   - `assets/clues/clue-3.png`
   - `assets/clues/clue-4.png`
   - `assets/clues/clue-5.png`

   *(Or point to `.jpg` / `.webp` filenames inside `assets/js/config.js`.)*

2. **Set your Instagram & website links**
   Open `assets/js/config.js` and update `websiteUrl`, `websiteLabel`, `instagramUrl`, and `instagramLabel`.

3. **Run locally**
   ```bash
   python3 -m http.server 8080 --bind 127.0.0.1
   ```
