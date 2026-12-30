# PGX Tech website

Local address: http://pgxtech.test (served by Laravel Herd from the `public` folder)

## Structure

- Main page: sections 1 to 6 of the document in order, then one panel with Contact Us on the left, Website Policies on the right, and the Website Disclaimer and copyright in small print below (sections 7 to 10)
- That panel is the footer, so it is also on every policy page
- Seven top tabs scroll to their section. The document (9.1) lists five; Vision and Mission and Our Strategy and Approach were added
- Six policy pages, kept separate because section 10 of the document asks for standalone pages

## Making changes

- `config.json`: contact email, effective date, live domain and agreed wording changes
- `content/document-v2.json`: all page wording, taken from the V2.0 Word file
- `src/`: styles, photos, font and the small script for the tabs and phone menu
- `build.mjs`: page layouts

Do not edit `public` directly, because every build replaces it.

```
npm run build        rebuild the site
npm run check        rebuild, then compare all wording and links with the document
npm run check:live   same, but fails while a blank is open or the live domain is not set
```

## Before going live

- [ ] Replace the text logo with the real PGX Tech logo (header in `build.mjs`, and `src/images/favicon.svg`)
- [ ] Client to agree to the two added tabs
- [ ] Set `liveDomain` in `config.json`
- [ ] Set the host to show `404.html` for missing pages, and turn on HTTPS
- [ ] Send a test email to admin@pgx.com.my
- [ ] `npm run check:live` passes, then upload the contents of `public`

Confirmed as settled on 30 December 2026: shorter text in 10.6.2, delete account option in the app, Pahang Gold photo permission, store developer name, and "Proposed targets" and "No fee is proposed" stay as in the document.
