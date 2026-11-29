# Leading the Startup

Interactive case studies on leadership traits for first-time managers and supervisors.
BA 550, Oregon State University, Fall 2026.

Each case shows the story on the left and the decisions on the right. When a learner picks an option, the site shows whether it was the best choice, its reflex (Team Leader, Avoider, Dictator or Fixer), the explanation from the case document, and its references. Learners can open the explanation for every option, and see a results summary at the end.

## What's in this folder

```
index.html              The page (you don't need to edit it)
assets/style.css        Look and layout
assets/app.js           How the site works (you don't need to edit it)
cases/manifest.js       Site title, intro, team names, and the list of cases
cases/case-1-....js     One data file per case
tools/docx_to_case.py   Turns a case .docx into a data file
.nojekyll               Tells GitHub Pages to serve the files as they are
```

To preview on your own computer, double-click `index.html`. It works without a server.

## Put the site on GitHub Pages

You need a free GitHub account. One person on the team can do this and add the others as collaborators.

### Option A: in the browser (no software needed)

1. Go to https://github.com/new.
2. Name the repository, for example `leading-the-startup`. Set it to **Public** (GitHub Pages is free for public repositories). Click **Create repository**.
3. On the new repository page, click **uploading an existing file**.
4. Open this folder on your computer, select everything inside it (including the `assets`, `cases` and `tools` folders), and drag it onto the page. Click **Commit changes**.
   - `.nojekyll` is a hidden file. If your computer hides it, that's OK; the site still works.
5. Go to **Settings → Pages**. Under **Build and deployment**, set **Source** to **Deploy from a branch**, choose **main** and **/ (root)**, and click **Save**.
6. Wait a minute or two, then refresh the Pages settings screen. Your link appears at the top, in this form:
   `https://YOUR-USERNAME.github.io/leading-the-startup/`

### Option B: with Git on the command line

```bash
cd leading-the-startup          # this folder
git init
git add .
git commit -m "Case study site"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/leading-the-startup.git
git push -u origin main
```

Then do step 5 above to turn on Pages.

### Give teammates access

**Settings → Collaborators → Add people**, then enter each teammate's GitHub username.

## Add Case 4 (or any new case)

The Word file needs the same layout as the other cases:

- a first line like `Case 4: Title`
- `Written by:`, `Leadership topic:`, `Main textbook source for the topic:` and `Learning objective:` lines
- the headings `Context box`, `Story`, `Questions`, `Question 1` … `Question 5`, and `Sources`
- under each question, a `Leadership trait:` line, a `Question:` line, and one 5-column table:
  `Opt. | Correct | Reflex | Answer text | Feedback (1 to 3 sentences) + Reference`
- an `X` in the Correct column for exactly one option, and `Reference:` before the references in each feedback cell (separate several references with semicolons)

### The quick way (recommended)

You need Python 3 (on a Mac it's usually already installed; on Windows, get it from python.org).

1. Open a terminal in this folder.
2. Run:
   ```bash
   python3 tools/docx_to_case.py "path/to/BA 550 Final Project Case 4.docx"
   ```
   On Windows, use `python` instead of `python3`.
3. The script creates `cases/case-4-....js`, adds it to `cases/manifest.js`, and removes the "Coming soon" card. It also lists anything it couldn't find, such as a question with no option marked correct.
4. Double-click `index.html` to check the new case.
5. Upload the changed files to GitHub: the new file in `cases/` and the updated `cases/manifest.js`. In the browser, open the `cases` folder on GitHub, click **Add file → Upload files**, drag both files in, and commit. With Git: `git add . && git commit -m "Add case 4" && git push`.

The site updates on GitHub Pages within a couple of minutes.

### Fixing text later

Edit the Word file and run the script again. It replaces the old data file for that case number.

You can also edit a `cases/case-*.js` file directly in GitHub (click the file, then the pencil icon). Keep the quotes and commas as they are. The `story`, `sources`, `textbook` and context `value` fields are HTML, so `&` must be written as `&amp;`.

## Change the site title, intro or team names

Edit `cases/manifest.js`. The text between `/*BEGIN*/` and `/*END*/` must stay valid JSON: double quotes around every name and value, and a comma between items but not after the last one.

## Notes

- Progress (which options a learner picked) is saved in their own browser only. Nothing is sent anywhere.
- The site loads two fonts from Google Fonts. Everything else is in this folder.
