# Blind Tech Hub brand kit

Everything here is the brand: one mark, one blue, one set of files at the sizes
YouTube and the website ask for.

## The mark, in plain words

A white dot with two curved lines coming off its right side, sitting on a deep
blue rounded square. The dot is a voice; the two curves are what it sends out.
That is the whole idea: the apps talk, and they talk because a screen reader is
built in from the first line, not added afterwards.

Nothing else is in the mark. No picture of a person, no hand on a keyboard, no
cane, no eye. It is two shapes: a dot and two curves.

## Why it is drawn that way

- **It survives being small.** A browser tab shows a site's icon at 16 pixels
  across. Letters and thin details turn to mush at that size; a dot with two
  thick curves still reads as a dot with two thick curves. The 16 and 32 pixel
  files use a heavier cut of the same drawing, with fewer, fatter strokes.
- **It works in one colour.** Take the blue away and the mark is still the
  mark: white on a dark photo, black on a letterhead, one ink on a T-shirt.
  Files for all three are here.
- **It has contrast to spare.** White on the brand blue is 10 to 1, well past
  the 4.5 to 1 that body text needs. Nothing in the mark is carried by colour
  alone, so it survives colour blindness, greyscale and high contrast mode.
- **It does not fight the site.** The site's header band is already that blue
  with white text, so the mark on the band is the same two colours, drawn in
  white only, with no box around it.

## Colours

| Name | Hex | RGB | Used for |
| --- | --- | --- | --- |
| Brand blue | `#0b3d91` | 11, 61, 145 | The tile, the site header band |
| White | `#ffffff` | 255, 255, 255 | The mark, text on blue |
| Amber | `#ffc53d` | 255, 197, 61 | One accent only: the divider in the YouTube banner |
| Ink | `#0a1220` | 10, 18, 32 | The single-colour mark on light paper |

Contrast on brand blue: white 10 to 1, amber 6.4 to 1, pale blue text 7.6 to 1.

## Files

| File | Size | Use |
| --- | --- | --- |
| `bth-logo.svg` | vector | The mark on the blue tile. Master artwork. |
| `bth-logo-white.svg` | vector | The mark alone in white, for the site header or any blue background. |
| `bth-logo-mono.svg` | vector | The tile in near-black, for one-colour printing. |
| `bth-logo-1024.png` | 1024 x 1024 | App icon, social avatar, anywhere a big square is wanted. |
| `bth-logo-on-white-1024.png` | 1024 x 1024 | Blue mark on white, for a light background. |
| `bth-mark-white-1024.png` | 1024 wide | The mark alone, white on transparent. |
| `bth-mark-blue-1024.png` | 1024 wide | The mark alone, blue on transparent. |
| `bth-mark-black-1024.png` | 1024 wide | The mark alone, black on transparent. |
| `favicon.ico` | 16, 32 and 48 | The browser tab icon. Sits at the site root. |
| `favicon-16.png`, `favicon-32.png`, `favicon-48.png` | 16, 32, 48 | The same icon for browsers that prefer PNG. |
| `apple-touch-icon-180.png` | 180 x 180 | Home screen icon on iPhone and iPad. |
| `icon-192.png`, `icon-512.png` | 192, 512 | Android home screen and web app icons. |
| `youtube-banner-2560x1440.png` | 2560 x 1440 | The YouTube channel banner. |
| `youtube-profile-800.png` | 800 x 800 | The YouTube channel picture. |

## Where it is on the site

- `favicon.ico` sits at the site root, so every page picks it up, including
  any page that does not link it.
- Every page links the icon files in its head (all except `join.html`, which
  was left alone on purpose).
- The header mark is drawn in `style.css`, in the `.site-name a::before` rule,
  as an inline SVG data URI. It adds no request and no extra element, and it is
  decorative, so a screen reader still reads only "Blind Tech Hub".

## YouTube

- Banner: 2560 x 1440. Only the middle 1546 x 423 is guaranteed to be visible
  on every device, so all the words and the mark sit inside that box. The outer
  area is the same blue with faint rings, so a TV crop looks deliberate rather
  than cut.
- Profile picture: 800 x 800. YouTube crops it to a circle and shows it as
  small as 98 pixels, so the mark sits inside the middle and nothing is near
  the edge.
- Upload at YouTube Studio, then Customisation, then Branding, then Picture
  and Banner image.

## Rules

- Keep clear space around the mark equal to the height of the dot.
- Do not stretch, rotate, outline, or add a shadow to the mark.
- On the brand blue, use the white mark. On white or light paper, use the blue
  or black mark.
- The mark never carries text of its own; the name is set in type beside it.
