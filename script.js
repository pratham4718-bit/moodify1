
// =====================================
// MOODIFY - MUSIC WEBSITE
// =====================================

// 1. AUDIUS API

const AUDIUS_API = "https://api.audius.co/v1";

// 2. HTML ELEMENTS

const musicGrid = document.getElementById("musicGrid");
const musicHeading = document.getElementById("musicHeading");
const emptyMessage = document.getElementById("emptyMessage");

const playerTitle = document.getElementById("playerTitle");
const playerArtist = document.getElementById("playerArtist");
const playerCover = document.getElementById("playerCover");

const playBtn = document.getElementById("playBtn");
const playIcon = document.getElementById("playIcon");
const likeBtn = document.getElementById("likeBtn");

const progressTrack = document.getElementById("progressTrack");
const progressFill = document.getElementById("progressFill");

const currentTimeLabel = document.getElementById("currentTime");
const durationLabel = document.getElementById("duration");

const volumeBar = document.getElementById("volumeBar");
const volumeIcon = document.getElementById("volumeIcon");

// 3. AUDIO PLAYER

const audio = new Audio();

audio.preload = "metadata";
audio.volume = 0.7;

// 4. VARIABLES

let songs = [];
let currentSong = null;
let currentIndex = -1;

let favourites = JSON.parse(
    localStorage.getItem("moodifyFavourites") || "[]"
);

let recentlyPlayed = [];

let currentPage = "home";
let isSeeking = false;
let previousVolume = 0.7;


// 5. FORMAT SONG TIME

function formatTime(seconds) {

    if (!Number.isFinite(seconds)) {
        return "0:00";
    }

    const minutes = Math.floor(seconds / 60);

    const remainingSeconds = Math.floor(seconds % 60);

    return `${minutes}:${String(remainingSeconds).padStart(2, "0")}`;
}


// 6. FETCH MUSIC FROM AUDIUS

async function fetchAudiusTracks(query = "ambient") {

    emptyMessage.textContent = "Finding music for you...";

    try {

        const response = await fetch(
            `${AUDIUS_API}/tracks/search?query=${encodeURIComponent(query)}&limit=20`
        );

        if (!response.ok) {
            throw new Error("Unable to fetch music.");
        }

        const result = await response.json();

        return (result.data || [])
            .filter(track => track.is_streamable)
            .map(track => ({

                id: track.track_id,

                title: track.title || "Untitled track",

                artist: track.user?.name || "Unknown artist",

                artwork:
                    track.artwork?.["480x480"] ||
                    track.artwork?.["150x150"] ||
                    "",

                streamUrl:
                    `${AUDIUS_API}/tracks/${track.track_id}/stream`,

                mood: track.mood || "Chill"

            }));

    } catch (error) {

        console.error("Audius API Error:", error);

        emptyMessage.textContent =
            "Music could not be loaded. Please try again.";

        return [];
    }
}


// 7. DISPLAY SONG CARDS

function displaySongs(list) {

    musicGrid.innerHTML = "";
    emptyMessage.textContent = "";

    if (!list.length) {

        emptyMessage.textContent = "No songs found.";

        return;
    }

    list.forEach(song => {

        const card = document.createElement("article");

        card.className = "music-card";

        const artwork = document.createElement("div");

        artwork.className = "album-art";

        if (song.artwork) {

            const image = document.createElement("img");

            image.src = song.artwork;
            image.alt = "Album artwork";
            image.loading = "lazy";

            artwork.appendChild(image);

        } else {

            artwork.textContent = "♫";
        }

        const title = document.createElement("h3");

        title.textContent = song.title;

        const artist = document.createElement("p");

        artist.textContent = song.artist;

        card.append(artwork, title, artist);

        card.addEventListener("click", () => {
            selectSong(song);
        });

        musicGrid.appendChild(card);

    });
}


// 8. UPDATE PLAY BUTTON

function updatePlayButton() {

    playIcon.textContent = audio.paused ? "▶" : "Ⅱ";
}


// 9. UPDATE FAVOURITE BUTTON

function updateLikeButton() {

    const liked = currentSong &&
        favourites.some(item => item.id === currentSong.id);

    likeBtn.textContent = liked ? "♥" : "♡";

    likeBtn.classList.toggle("liked", Boolean(liked));
}


// 10. SELECT AND PLAY SONG

async function selectSong(song) {

    currentSong = song;

    currentIndex = songs.findIndex(
        item => item.id === song.id
    );

    playerTitle.textContent = song.title;

    playerArtist.textContent = song.artist;

    playerCover.innerHTML = "";

    if (song.artwork) {

        const image = document.createElement("img");

        image.src = song.artwork;
        image.alt = "Album artwork";

        playerCover.appendChild(image);

    } else {

        playerCover.textContent = "♫";
    }

    recentlyPlayed = [
        song,
        ...recentlyPlayed.filter(item => item.id !== song.id)
    ];

    updateLikeButton();

    audio.src = song.streamUrl;

    audio.load();

    resetProgress();

    try {

        await audio.play();

    } catch (error) {

        console.error("Playback Error:", error);

        emptyMessage.textContent =
            "This track could not play. Try another song.";
    }

    updatePlayButton();
}


// 11. PLAY AND PAUSE

playBtn.addEventListener("click", async () => {

    if (!currentSong) {

        if (songs.length > 0) {
            selectSong(songs[0]);
        }

        return;
    }

    if (audio.paused) {

        try {

            await audio.play();

        } catch (error) {

            console.error(error);
        }

    } else {

        audio.pause();
    }

    updatePlayButton();
});

audio.addEventListener("play", updatePlayButton);

audio.addEventListener("pause", updatePlayButton);


// 12. AUDIO TIME UPDATE

audio.addEventListener("loadedmetadata", () => {

    durationLabel.textContent = formatTime(audio.duration);

});

audio.addEventListener("timeupdate", () => {

    if (!audio.duration || isSeeking) {
        return;
    }

    const progress =
        (audio.currentTime / audio.duration) * 100;

    progressFill.style.width = progress + "%";

    currentTimeLabel.textContent =
        formatTime(audio.currentTime);

    progressTrack.setAttribute(
        "aria-valuenow",
        String(Math.round(progress))
    );
});


// 13. DRAGGABLE PROGRESS BAR

function seekFromPointer(event) {

    if (!audio.duration) {
        return;
    }

    const rect = progressTrack.getBoundingClientRect();

    let position =
        (event.clientX - rect.left) / rect.width;

    position = Math.max(0, Math.min(1, position));

    audio.currentTime = position * audio.duration;

    progressFill.style.width = (position * 100) + "%";

    currentTimeLabel.textContent =
        formatTime(audio.currentTime);

    progressTrack.setAttribute(
        "aria-valuenow",
        String(Math.round(position * 100))
    );
}

progressTrack.addEventListener("pointerdown", event => {

    if (!audio.duration) return;

    isSeeking = true;

    progressTrack.setPointerCapture(event.pointerId);

    seekFromPointer(event);
});

progressTrack.addEventListener("pointermove", event => {

    if (isSeeking) {
        seekFromPointer(event);
    }
});

function stopSeeking() {
    isSeeking = false;
}

progressTrack.addEventListener("pointerup", stopSeeking);

progressTrack.addEventListener("pointercancel", stopSeeking);

// Keyboard seeking: left and right arrows

progressTrack.addEventListener("keydown", event => {

    if (!audio.duration) return;

    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {

        event.preventDefault();

        audio.currentTime = Math.max(
            0,
            Math.min(
                audio.duration,
                audio.currentTime +
                (event.key === "ArrowRight" ? 5 : -5)
            )
        );
    }
});


// 14. NEXT SONG

function playNext() {

    if (!songs.length) return;

    const nextIndex =
        (currentIndex + 1) % songs.length;

    selectSong(songs[nextIndex]);
}

document.getElementById("nextBtn").addEventListener(
    "click",
    playNext
);


// 15. PREVIOUS SONG

function playPrevious() {

    if (!songs.length) return;

    if (audio.currentTime > 3) {

        audio.currentTime = 0;

        return;
    }

    const previousIndex =
        (currentIndex - 1 + songs.length) % songs.length;

    selectSong(songs[previousIndex]);
}

document.getElementById("previousBtn").addEventListener(
    "click",
    playPrevious
);


// 16. AUTO NEXT SONG

audio.addEventListener("ended", playNext);


// 17. FAVOURITES

likeBtn.addEventListener("click", () => {

    if (!currentSong) return;

    const exists = favourites.some(
        item => item.id === currentSong.id
    );

    if (exists) {

        favourites = favourites.filter(
            item => item.id !== currentSong.id
        );

    } else {

        favourites.push(currentSong);
    }

    localStorage.setItem(
        "moodifyFavourites",
        JSON.stringify(favourites)
    );

    updateLikeButton();

    if (currentPage === "favourites") {
        displaySongs(favourites);
    }
});


// 18. VOLUME CONTROL

function updateVolumeIcon() {

    if (audio.muted || audio.volume === 0) {

        volumeIcon.textContent = "×";

    } else if (audio.volume < 0.5) {

        volumeIcon.textContent = "◖)";

    } else {

        volumeIcon.textContent = "◖))";
    }
}

volumeBar.addEventListener("input", () => {

    audio.volume = Number(volumeBar.value);

    audio.muted = false;

    if (audio.volume > 0) {
        previousVolume = audio.volume;
    }

    updateVolumeIcon();
});

volumeIcon.addEventListener("click", () => {

    if (audio.muted || audio.volume === 0) {

        audio.muted = false;

        audio.volume = previousVolume || 0.7;

        volumeBar.value = audio.volume;

    } else {

        previousVolume = audio.volume;

        audio.muted = true;
    }

    updateVolumeIcon();
});


// 19. MOOD FILTER

async function loadMood(query, heading) {

    document.querySelectorAll(".mood-card").forEach(card => {
        card.classList.remove("selected");
    });

    musicHeading.textContent = heading;

    songs = await fetchAudiusTracks(query);

    displaySongs(songs);
}

document.querySelectorAll(".mood-card").forEach(card => {

    card.addEventListener("click", () => {

        card.classList.add("selected");

        currentPage = "mood";

        loadMood(
            card.dataset.query,
            card.dataset.mood + " music for you"
        );
    });
});


// 20. SIDEBAR NAVIGATION

function setActivePage(page) {

    currentPage = page;

    document.querySelectorAll(".nav-link").forEach(link => {

        link.classList.toggle(
            "active",
            link.dataset.page === page
        );
    });

    document.querySelectorAll(".mood-card").forEach(card => {
        card.classList.remove("selected");
    });
}

document.querySelectorAll(".nav-link").forEach(link => {

    link.addEventListener("click", async event => {

        event.preventDefault();

        const page = link.dataset.page;

        setActivePage(page);

        if (page === "home" || page === "discover") {

            musicHeading.textContent =
                page === "home"
                    ? "Made for your ears"
                    : "Discover music";

            songs = await fetchAudiusTracks(
                page === "home" ? "ambient" : "popular"
            );

            displaySongs(songs);

        }

        else if (page === "favourites") {

            musicHeading.textContent = "Your favourites";

            displaySongs(favourites);

        }

        else if (page === "recent") {

            musicHeading.textContent = "Recently played";

            displaySongs(recentlyPlayed);

        }

        else if (page === "search") {

            musicHeading.textContent = "Search your music";

            musicGrid.innerHTML = "";

            emptyMessage.textContent = "";

            const input = document.createElement("input");

            input.id = "musicSearch";

            input.className = "search-input";

            input.placeholder =
                "Search songs, artists or genres...";

            input.type = "search";

            musicGrid.appendChild(input);

            input.addEventListener("keydown", async event => {

                if (
                    event.key !== "Enter" ||
                    !input.value.trim()
                ) {
                    return;
                }

                const query = input.value.trim();

                songs = await fetchAudiusTracks(query);

                musicHeading.textContent =
                    "Search results: " + query;

                displaySongs(songs);
            });

            input.focus();
        }

    });
});


// 21. VIEW ALL

document.getElementById("viewAllBtn").addEventListener(
    "click",
    async () => {

        setActivePage("home");

        musicHeading.textContent = "Made for your ears";

        songs = await fetchAudiusTracks("ambient");

        displaySongs(songs);
    }
);


// 22. EXPLORE MOODS BUTTON

document.getElementById("exploreBtn").addEventListener(
    "click",
    () => {

        document.getElementById("moodSection").scrollIntoView({
            behavior: "smooth"
        });
    }
);


// 23. RESET PROGRESS

function resetProgress() {

    progressFill.style.width = "0%";

    currentTimeLabel.textContent = "0:00";

    durationLabel.textContent = "0:00";

    progressTrack.setAttribute("aria-valuenow", "0");
}


// 24. START WEBSITE

async function startMoodify() {

    songs = await fetchAudiusTracks("ambient");

    displaySongs(songs);

    updatePlayButton();

    updateVolumeIcon();
}

startMoodify();
