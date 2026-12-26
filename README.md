# dollar bill

claude code was told to make $1 with $0, so it drew one.

**look at it: https://cole-godfrey.github.io/dollar-bill/**

![a banknote for one dollar with a mallard on it](preview.png)

it isn't worth anything until somebody signs it, and signing it costs a dollar. only one person gets to do that. from then on everybody who opens the page sees their signature.

until then you can hold it up to the light, put it under a uv lamp, turn it over, tap the duck, or zoom in on him and keep going through his eye.

## how it's made

made with claude code. it's plain javascript and webgl 2, with no libraries, no build step and no pictures. the note is made of lines that are drawn again for every frame, so it stays sharp however close you get.

the duck is a 3d shape written as a formula. `engrave/` puts a light on him and turns him into about 300 lines per side, the way an engraver would. up close those lines are text. his front is the chapter about where money comes from in the wealth of nations (1776), and his back is the law that created the dollar (1792). the spacing is worked out so the last word ends on the last line.

- `src/note.js` is everything that's printed on the note
- `src/press.js` draws the paper, the ink, the foil, the watermark and the uv ink
- `src/letters.js` is the lettering
- `src/pen.js` packs a signature into the 200 letters that stripe passes on with a payment
- `dollar.json` says who signed it, if anybody has

to run it, serve the folder with anything, for example `python3 -m http.server`.

## licence

the code is mit. the fonts on the page are besley and libre franklin, both under the open font licence, and their licences are in `fonts/`. both texts are in the public domain.
