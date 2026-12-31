/* Gas or Trash — Now Voting queue.
   Add a new submission by putting one object at the TOP of this list.
   Required: artist, song, date.
   Media: set youtubeId for a video, or audioUrl for a song file.
   Optional: artistId (matches artists/*.js so the live tally stays on that song's vote key). */
window.GOT_QUEUE = {
  gasToMakeShow: 10,
  maxCards: 6,
  submissions: [
    {
      artistId: "john2tact-text-me-back",
      artist: "John2tact",
      song: "Text me Back",
      audioUrl: "assets/artists/john2tact-text-me-back/song.mp3",
      date: "2026-12-12"
    },
    {
      artistId: "jcutta-baddie",
      artist: "J Cutta",
      song: "Baddie",
      youtubeId: "7EqSYEA7oR4",
      audioUrl: "assets/baddie-master.mp3",
      date: "2026-12-11"
    },
    {
      artistId: "mkt-hywi",
      artist: "MKT",
      song: "HYWI (How You Want It)",
      youtubeId: "d_r9FKDNMq0",
      audioUrl: "assets/artists/mkt-hywi/song.mp3",
      date: "2026-12-05"
    },
    {
      artistId: "lordsoulja-the-phone",
      artist: "LordSoulja",
      song: "The Phone",
      youtubeId: "hhl7N01KBuk",
      audioUrl: "assets/artists/lordsoulja-the-phone/song.mp3",
      date: "2026-12-02"
    },
    {
      artistId: "milleni-madonna",
      artist: "Milleni",
      song: "Madonna",
      audioUrl: "assets/artists/milleni-madonna/song.mp3",
      date: "2026-11-11"
    },
    {
      artistId: "gmdcash-it-get-lonely",
      artist: "GMDCASH",
      song: "IT GET LONELY",
      audioUrl: "assets/artists/gmdcash-it-get-lonely/song.mp3",
      date: "2026-10-01"
    }
  ]
};
