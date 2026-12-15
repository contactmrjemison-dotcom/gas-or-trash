/* ============================================================
   TrunkBang Sessions Radio — playlist
   ------------------------------------------------------------
   Add a song by copying one block below and changing the fields.
   The radio shuffles through this list (random, no immediate
   repeats). Track types:
     "audio"   src = mp3 file in this repo, cover = artwork
     "video"   src = mp4/webm file in this repo (plays the video)
     "youtube" src = YouTube embed URL
               (https://www.youtube.com/embed/VIDEO_ID)
     "spotify" src = Spotify embed URL
               (https://open.spotify.com/embed/track/TRACK_ID)
   Embeds (youtube/spotify) can't autoplay with sound, so the
   first track on page load is always an audio/video track;
   embeds come up in the shuffle after that.
   ============================================================ */
window.GOT_RADIO_PLAYLIST = [
  {
    id: "maze-last-year",
    title: "Last Year",
    artist: "mAze",
    type: "spotify",
    src: "https://open.spotify.com/embed/album/6Fv7v6MSVubJFFC9bwLEbu",
    cover: "assets/brand/square-fire-text.jpg",
    link: "https://open.spotify.com/album/6Fv7v6MSVubJFFC9bwLEbu"
  },
  { id: "jcutta-baddie", title: "Baddie", artist: "J Cutta", type: "audio", src: "assets/baddie-master.mp3", cover: "assets/baddie-cover.jpg" },
  { id: "john2tact-text-me-back", title: "Text me Back", artist: "John2tact", type: "audio", src: "assets/artists/john2tact-text-me-back/song.mp3", cover: "assets/artists/john2tact-text-me-back/cover.jpg" },
  { id: "j-nyce-let-go", title: "Let Go", artist: "J-Nyce", type: "audio", src: "assets/artists/j-nyce-let-go/song.mp3", cover: "assets/artists/j-nyce-let-go/cover.jpg" },
  { id: "lordsoulja-the-phone", title: "The Phone", artist: "LordSoulja", type: "audio", src: "assets/artists/lordsoulja-the-phone/song.mp3", cover: "assets/artists/lordsoulja-the-phone/cover.jpg" },
  { id: "lordsoulja-trouble", title: "Trouble", artist: "LordSoulja", type: "audio", src: "assets/artists/lordsoulja-trouble/song.mp3", cover: "assets/artists/lordsoulja-trouble/cover.jpg" },
  { id: "funeral-cinderella", title: "Cinderella", artist: "Funeral ft. Big Bp", type: "audio", src: "assets/artists/funeral-cinderella/song.mp3", cover: "assets/artists/funeral-cinderella/cover.jpg" },
  { id: "milleni-madonna", title: "Madonna", artist: "Milleni", type: "audio", src: "assets/artists/milleni-madonna/song.mp3", cover: "assets/artists/milleni-madonna/cover.jpg" },
  { id: "mkt-hywi", title: "HYWI (How You Want It)", artist: "MKT", type: "audio", src: "assets/artists/mkt-hywi/song.mp3", cover: "assets/artists/mkt-hywi/cover.jpg" },
  { id: "james-diem-float", title: "FLOAT", artist: "James Diem", type: "audio", src: "assets/artists/james-diem-float/song.mp3", cover: "assets/artists/james-diem-float/cover.jpg" },
  { id: "gmdcash-it-get-lonely", title: "IT GET LONELY", artist: "GMDCASH", type: "audio", src: "assets/artists/gmdcash-it-get-lonely/song.mp3", cover: "assets/artists/gmdcash-it-get-lonely/cover.jpg" },
  { id: "gmdcash-salt-shaker", title: "SALT SHAKER", artist: "GMDCASH", type: "audio", src: "assets/artists/gmdcash-salt-shaker/song.mp3", cover: "assets/artists/gmdcash-salt-shaker/cover.jpg" },
  { id: "primo-dollaz-candy-rain", title: "Candy Rain YN mix", artist: "Primo Dollaz", type: "audio", src: "assets/artists/primo-dollaz-candy-rain/song.mp3", cover: "assets/artists/primo-dollaz-candy-rain/cover.jpg" },
  { id: "blu-sauc3-blue-pill", title: "Blue Pill (Clean)", artist: "Blu Sauc3", type: "audio", src: "assets/artists/blu-sauc3-blue-pill/song.mp3", cover: "assets/artists/blu-sauc3-blue-pill/cover.jpg" },
  { id: "blu-sauc3-okay", title: "Okay (Clean)", artist: "Blu Sauc3 feat. 007Murc", type: "audio", src: "assets/artists/blu-sauc3-okay/song.mp3", cover: "assets/artists/blu-sauc3-okay/cover.jpg" },
  { id: "blu-sauc3-money-in-the-way", title: "Money In The Way (Clean)", artist: "Blu Sauc3", type: "audio", src: "assets/artists/blu-sauc3-money-in-the-way/song.mp3", cover: "assets/artists/blu-sauc3-money-in-the-way/cover.jpg" }
];
