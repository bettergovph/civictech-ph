# Peso sign font

DM Sans, the site font, has no ₱ (U+20B1). Without this file every peso amount falls back to
whatever font the reader's device has.

`peso.woff2` holds one glyph, ₱, for weights 400 to 800. It is the subset Google Fonts serves for
[Geist](https://fonts.google.com/specimen/Geist), whose weight and height sit closest to DM Sans.
It is licensed under the SIL Open Font License 1.1, in `peso-OFL.txt`. `tokens.css` loads it for
U+20B1 only.

To make it again, request `https://fonts.googleapis.com/css2?family=Geist:wght@400..800&text=₱` with
a current browser's user agent, and download the file it names.
