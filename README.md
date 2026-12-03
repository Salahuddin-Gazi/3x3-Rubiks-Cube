# 3×3 Rubik's Cube Patterns

Interactive 3×3 Rubik's Cube pattern explorer: drag cubes to spin them, build patterns, practise advanced moves, race them, or learn to solve.

## Structure

```
index.html      # markup
css/style.css   # styles
js/data.js      # pattern data
js/app.js       # app logic
.nojekyll       # serve files as-is on GitHub Pages
```

## Run locally

Open `index.html` in a browser, or serve it:

```bash
python3 -m http.server 8000
```

## Deploy to GitHub Pages

1. Push this folder to a GitHub repo.
2. Repo **Settings → Pages → Build and deployment**: Source = *Deploy from a branch*, Branch = `main`, folder = `/ (root)`.
3. The site goes live at `https://<user>.github.io/<repo>/`.

Pattern algorithms and guide links: [rubikscubeonline.com](https://rubikscubeonline.com/patterns/3x3).
