/* LearnTW · What's new: every version's changes, newest first, for the note after an update and Settings.
   Made from CHANGELOG.md by `npm run changelog`: don't edit it by hand. */
const CHANGES = [
  {
    "v": "v1.7.5",
    "d": "2026-12-05",
    "s": [
      [
        "Fixed",
        [
          "On a small phone, More help no longer pushes the answer box off the screen: it only adds what the question doesn’t already show.",
          "The hint line now sits right under the answer box, where you can see it on a small phone.",
          "The list of books to install is called \"More books\" (they come from the site, not GitHub).",
          "Sync waits up to a minute for the server instead of 30 seconds, so a big first sync on a weak signal can finish."
        ]
      ]
    ]
  },
  {
    "v": "v1.7.4",
    "d": "2026-12-05",
    "s": [
      [
        "Fixed",
        [
          "Sync no longer gets stuck when the account server doesn’t answer: it gives up after 30 seconds and tries again later.",
          "When sync can’t reach the server, it says so in plain words instead of the browser’s own message."
        ]
      ]
    ]
  },
  {
    "v": "v1.7.3",
    "d": "2026-12-05",
    "s": [
      [
        "Fixed",
        [
          "Hint no longer gives away a one-character word such as 個: it shows the start of the pinyin instead."
        ]
      ]
    ]
  },
  {
    "v": "v1.7.2",
    "d": "2026-12-05",
    "s": [
      [
        "Fixed",
        [
          "The books to install no longer disappear when GitHub is busy: the app reads the list from the site itself, and keeps the last list it saw.",
          "Loading a book from the deck screen downloads it from the site too, so GitHub’s hourly limit doesn’t stop it.",
          "A book installed before example sentences had pinyin and English is offered as an update, which adds them and keeps your progress.",
          "More help no longer gives the answer away: it shows the rest of the card with half of the answer, and Show answer is the only step that shows all of it."
        ]
      ]
    ]
  },
  {
    "v": "v1.7.1",
    "d": "2026-12-05",
    "s": [
      [
        "Fixed",
        [
          "What’s new is no longer used up when a reload during an update loads an old list of changes: it shows on the next start instead."
        ]
      ]
    ]
  },
  {
    "v": "v1.7.0",
    "d": "2026-12-05",
    "s": [
      [
        "Added",
        [
          "When something goes wrong, the app sends a short error report (the error and the browser’s name, nothing about you or your progress), so bugs on your phone get fixed. See PRIVACY.md."
        ]
      ],
      [
        "Fixed",
        [
          "After an update, reloading could load the new page with the old scripts, so the What’s new note was skipped."
        ]
      ]
    ]
  },
  {
    "v": "v1.6.1",
    "d": "2026-12-05",
    "s": [
      [
        "Fixed",
        [
          "Measure word drill: a noun shows its own meaning. 一＿工作 said \"to work\" instead of \"job\"."
        ]
      ]
    ]
  },
  {
    "v": "v1.6.0",
    "d": "2026-12-05",
    "s": [
      [
        "Added",
        [
          "Measure word drill (Practice modes): pick the measure word that fits, like 本 in 一＿書. It uses the measure words from your lessons so far, and the answer says what each one is for and which others fit too."
        ]
      ]
    ]
  },
  {
    "v": "v1.5.1",
    "d": "2026-12-04",
    "s": [
      [
        "Fixed",
        [
          "What’s new now also shows after an update on a device that has no books yet.",
          "If the browser won’t save settings, the What’s new note no longer comes back on every start."
        ]
      ]
    ]
  },
  {
    "v": "v1.5.0",
    "d": "2026-12-04",
    "s": [
      [
        "Added",
        [
          "What’s new: after the app updates, a short note on the home page says what changed. Settings › What’s new lists every version."
        ]
      ]
    ]
  },
  {
    "v": "v1.4.1",
    "d": "2026-12-04",
    "s": [
      [
        "Fixed",
        [
          "The app updates itself again. v1.4.0 left out a file the update needed, so installed apps stayed on the old version, and books already installed didn’t get their word types."
        ]
      ]
    ]
  },
  {
    "v": "v1.4.0",
    "d": "2026-12-04",
    "s": [
      [
        "Added",
        [
          "Word types: the answer shows the book’s part of speech before the meaning (N, Vs, V-sep…). Tap it to see what it means, with examples. Books already installed get them too, without downloading again.",
          "Settings › People’s names: learn the book’s characters and famous people like other words, after all other new words, or not at all.",
          "Importing a deck: a 詞 field for its part of speech."
        ]
      ],
      [
        "Changed",
        [
          "A person’s name is no longer asked from its English alone (\"a woman from Taiwan\" fits several people). Typing the English for a name, the name in pinyin (\"Chen Yuemei\") or just \"name\" counts as right."
        ]
      ]
    ]
  },
  {
    "v": "v1.3.0",
    "d": "2026-12-04",
    "s": [
      [
        "Added",
        [
          "Back: when you look more than one card back, a Next button (or N) steps forward one card."
        ]
      ],
      [
        "Changed",
        [
          "With Draw after the answer on, stroke order (Animate, Practise) is in the Draw it pad, and the note drawer is just notes and dictionaries. With it off, the drawer is as before.",
          "Back keeps the note drawer and the Draw it pad at the bottom, for the card you’re looking at."
        ]
      ]
    ]
  },
  {
    "v": "v1.2.2",
    "d": "2026-12-04",
    "s": [
      [
        "Fixed",
        [
          "Back (the card before) no longer shows the drawing pad’s character as big misshapen blobs; the pad is left out of that view."
        ]
      ]
    ]
  },
  {
    "v": "v1.2.1",
    "d": "2026-12-04",
    "s": [
      [
        "Fixed",
        [
          "Draw after the answer: a word is only offered for drawing when every character has stroke data, so you never draw half a word.",
          "Draw after the answer: ending a session while the pad is open now closes it."
        ]
      ]
    ]
  },
  {
    "v": "v1.2.0",
    "d": "2026-12-04",
    "s": [
      [
        "Added",
        [
          "Draw after the answer (Settings › On the card, off by default): after each answer, draw the word stroke by stroke on a small pad. Practice only: it doesn’t change the score or when the word comes back. Skip, Next or Enter moves on. Works offline with the stroke data that comes with each book."
        ]
      ]
    ]
  },
  {
    "v": "v1.1.1",
    "d": "2026-12-04",
    "s": [
      [
        "Fixed",
        [
          "Restoring a backup made on a device whose clock ran ahead no longer overrides a recall target you chose later.",
          "Dimmed settings can’t be changed by accident: Recall target with the Simple scheduler, and New words a day while Learn new words is off."
        ]
      ]
    ]
  },
  {
    "v": "v1.1.0",
    "d": "2026-12-04",
    "s": [
      [
        "Added",
        [
          "Recall target in Settings › Schedule (80–95%, default 90%): lower means fewer reviews but more forgetting. FSRS uses it from each word’s next answer. It’s saved in backup files."
        ]
      ]
    ]
  },
  {
    "v": "v1.0.0",
    "d": "2026-12-04",
    "s": [
      [
        "Changed",
        [
          "New version numbers: v1.0.0 instead of v76. From now on the number says what kind of change it is."
        ]
      ],
      [
        "Fixed",
        [
          "Undoing an answer while a sync was sending it now reaches your other devices too (before, they kept the answer).",
          "Answers restored from a backup keep their time when synced from a device whose clock is wrong."
        ]
      ]
    ]
  }
];
