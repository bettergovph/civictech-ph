# Peso sign font

The page is set in Archivo, which Google Fonts serves in parts. This one glyph saves readers a second
large part, only for ₱ (U+20B1), and is the same at every width and weight. The site's own font,
DM Sans, has no ₱ at all.

`peso.woff2` holds one glyph, ₱, for weights 400 to 800. It is the subset Google Fonts serves for
[Geist](https://fonts.google.com/specimen/Geist), whose weight and height sit close to both.
It is licensed under the SIL Open Font License 1.1, in `peso-OFL.txt`. `tokens.css` loads it for
U+20B1 only.

To make it again, request `https://fonts.googleapis.com/css2?family=Geist:wght@400..800&text=₱` with
a current browser's user agent, and download the file it names.
