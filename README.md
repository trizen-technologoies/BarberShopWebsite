# Strop

A demo barbershop website that Trizen Technologies uses to pitch barbershops. Strop is a fictional barbers in Manchester's Northern Quarter.

There are two pages:

- **`index.html`**: the shop's website.
- **`owner.html`**: the owner's side. It shows the booking a visitor just made on the website.

## Run it

```
npm install
npm run dev       # work on the site at http://localhost:5176
npm run build     # create the finished site in dist/
npm run preview   # view the finished site at http://localhost:4176
npm run media     # rebuild public/media from the sources in media/
```

## How the opening works

The opening is one film from Google Flow: the shop's closed doors at night, the doors opening, a slow push through the shop to Sully at work, and his clippers on a client's fade. It follows the scroll: scroll down and it moves forward, stop and it holds, scroll up and it runs backwards. Then the page rises over its last frame like a sheet, and the film sinks back beneath it.

- **The cut:** only the first 10.5 seconds of the 15-second film are used. The last 4.4 seconds repeated the same close-up, which on a scrolled film is only more scrolling for nothing. `KEEP` in `scripts/prepare_media.py` sets how many frames are used.
- **The pacing:** the scroll doesn't move through the film evenly. The closed doors pass quickly, the doors opening and the walk through the shop take the most scrolling, and the last stretch holds still so the final line and its buttons can be read. That is `PACE` at the top of `src/hero/hero.js`.
- **The words:** each line holds for a stretch of frames (`COPY` in `src/hero/hero.js`): "Step inside" on the doors, "No appointment? No problem" as they open, "Same hands since 2016" in the shop, "Short back. Sharp sides." on the clippers.
- **The frames:** the film is a sequence of pictures, one per frame, drawn to a canvas (`src/hero/frames.js`, the same player as the Morrow demo). Showing a picture is instant in either direction, where seeking inside a video is not, so scrubbing stays smooth. Computers get 1920 px frames, small landscape screens 1280 px, and phones held upright a 648 × 1080 upright strip that follows the subject (`FOCUS` in `scripts/prepare_media.py`).
- **The loader:** two green doors with brass handles. The name rises between them while the film loads, then they swing apart onto the film's first frame, which is the same pair of doors.
- Along the bottom, a reel counter shows the film's timecode and a brass line shows how far through it you are. The pointer makes the film drift slightly, as if the camera breathes.

With reduced motion turned on, each line shows a still instead of the moving film.

## The rest of the site

- **Ticker tapes:** two bands of words crossing at the top of the page. They speed up with the scroll and turn round when you scroll back up.
- **The shop, live:** the time in Manchester on a split-flap clock, what each chair is doing right now (cutting and when it's free, free, or day off), how long a walk-in would wait, and **Join the queue**, which holds a place from your phone. When the shop is closed it says so and offers a booking instead. The chairs are made up but steady: the same minute always shows the same thing. Under the photo of the shop, "Good to know": the practical things people ask before they come in (walk-ins, paying, coffee and Wi-Fi, access, parking).
- **Prices:** a felt letter board, the kind every barbers has on the wall. Tap a line and a brass pointer slides to it, and the card beside it rolls to the price and says who is best for it. "Book this" carries the choice into the booking.
- **The barbers:** a 3D carousel of the three barbers. Drag it, swipe it, use the arrows or the keyboard. Each card shows when that barber is next free, and "Book with …" carries them into the booking.
- **The work:** six photos, each opening full screen from its tile, plus reviews.
- **Book:** service, barber, day and time, then a name and a mobile. Choosing a service or a barber moves on by itself. Times come from each barber's diary, with their days off. Confirming shows the text the customer would get on a phone, offers the booking as a calendar file, and keeps it in this browser (`localStorage`) for the owner's side.
- **Visit:** a live open or closed line in UK time, today's hours marked, directions, and a real map.
- **The ending:** "See you in three weeks" over the shopfront at dusk, then "Imagine this for your shop" and a link to Trizen.

## The map

The map is a real street map from [OpenFreeMap](https://openfreemap.org), built on OpenStreetMap data. It needs no account or key, and commercial use is allowed as long as the credit in the map's corner stays visible.

- Its light style is recoloured in Strop's bottle green and brass by `src/sections/map.js`, with the Northern Quarter's buildings in 3D.
- MapLibre and the map data load only as the Visit section comes near. When the map comes into view, the camera glides from Piccadilly station to the shop.
- If the map can't load (offline, or no WebGL), the drawn map underneath stays.
- The pin and the glide's starting point are `location` and `approach` in `src/data/shop.js`. For a real client, set them to their address and nearest station or main road. The address in this demo is made up; the pin sits by Stevenson Square.

## The owner's side

A one-click login, then:

- **Bookings:** this week's bookings and enquiries, with the visitor's own at the top. It opens by itself, and its automatic steps tick off live: the confirmation text, Sully's diary, Sully's phone. The rest are made up, to show where customers come from (Instagram, Google, TikTok, a missed call answered by an AI receptionist with its transcript, the walk-in queue, a "Due a trim?" rebooking text) and what happens to each.
- **Chairs:** the day of the visitor's booking, chair by chair in half-hours, with the visitor in brass.
- If the visitor joined the walk-in queue, a line at the top says so.

If nobody has booked in this browser yet, it shows an example booking and says so. Nothing is sent and nothing leaves the browser.

## Personalising for a prospect

Add `?shop=Name&town=Town` to the link, for example `index.html?shop=Kut%20Kings&town=Leeds`. The ending then reads "Imagine this for Kut Kings", the Trizen line reads "A concept for Kut Kings · Leeds", and the owner's side carries the name too. The name lasts for the visit and is only ever written as plain text.

## Filming the reel

The promo reel is filmed by hand, off a laptop screen.

- Film the finished site (`npm run build`, then `npm run preview`), not the development server.
- Use the browser full screen, with the bookmarks bar hidden, the room dark and the laptop brightness up.
- Lock the phone camera's exposure and focus, and film in 4K.
- Scroll slowly through the opening; it's paced to reward it. Then pick a line on the board, book through to the text on the phone, and open the owner's side.
- For a reel made for one shop, open the site with `?shop=` first (see above).

## Where things live

| Path | What it holds |
| --- | --- |
| `index.html`, `owner.html` | All the page content |
| `src/styles/base.css` | Colours, fonts and shared parts, with the colours and fonts at the top |
| `src/styles/site.css`, `src/styles/owner.css` | Each page's layout |
| `src/data/shop.js` | Name, address, hours, barbers, services, prices, reviews, map pin |
| `src/data/booking.js` | The barbers' diaries, keeping the booking and queue place in the browser, the text message |
| `src/data/live.js` | What each chair is doing right now, and the walk-in wait |
| `src/data/time.js` | The time in Manchester, and whether the shop is open |
| `src/hero/` | The opening film |
| `src/sections/` | The tapes, the live board, the letter board, the barbers, the work, the booking, the visit section and its map |
| `src/ui/` | The loader, the bar along the top, the pointer ring, the scroll entrances, personalising |
| `src/owner/` | The owner's side: the made-up bookings and the dashboard |
| `media/Barber_cutting_client_hair_0b8775a4_1080p.mp4` | The opening film, exactly as it came from Google Flow |
| `media/images/` | The photos, exactly as they came from ChatGPT (S1 to S11) |
| `media/WhatsApp Video …mp4` | The reference reel the site was briefed from (not used by the site) |
| `public/media/` | Web-ready media, generated from `media/` |
| `scripts/prepare_media.py` | Builds `public/media/` from the sources |

## Changing media

Replace the film or a photo in `media/`, then run `npm run media`. This needs ffmpeg, and Python with numpy, Pillow and scipy. It takes about a minute and a half. It rebuilds everything in `public/media` (the favicon sits outside it), so never edit that folder by hand.

What it does:

- **The film:**
  - keeps the first `KEEP` frames
  - removes the Gemini sparkle near the bottom-right corner by measuring its exact transparency from the film itself and reversing the blend, rather than blurring over it; its position is `MARK_X` and `MARK_Y`
  - saves every kept frame as a WebP picture in three sets, and writes `film.json`
- **The photos:**
  - fixes a green tint the AI left on Dev's fingers in S3 (`HANDS` marks where)
  - gives every photo the same light grade, so photos made one at a time look like one shoot
  - saves each in a large and a small size, plus small square portraits of the three barbers for the booking and the owner's side

With a different film, update `KEEP`, `FOCUS` and the sparkle position in the script, and `COPY` and `PACE` in `src/hero/hero.js`. The film here shows Sully, so the opening's third line names him.

One photo to replace when there's time: in S11 ("The reveal"), the barber holding the mirror doesn't look like Dev in S3. Make it again in ChatGPT with S3 attached, save it over `media/images/S11.png`, and run `npm run media`.

## Re-skinning for a client

Change:

- the colours and fonts at the top of `src/styles/base.css`
- the shop's details in `src/data/shop.js`, including the barbers, the prices and where the map's pin goes
- the name in `index.html` and `owner.html`
- the media
