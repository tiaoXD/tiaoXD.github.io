
window.BINGO_CONFIG = {
    // Replace this with your actual Cloudflare Worker URL.
    apiBase: "https://2027-bingo-api.jw103880.workers.dev",

    // How often a card checks for changes made on another device.
    refreshIntervalMs: 15000,

    boards: {
        jackson: {
            name: "Jackson",
            ready: true,

            image: "https://user54606.na.imgto.link/public/20261227/748063d0c66bd1a3205b27a2-img5.avif",

            // These are percentages of the complete image.
            // They will need to be adjusted to the printed 5x5 grid.
            grid: {
                left: 6.1,
                top: 12.5,
                width: 86.2,
                height: 81
            },

            // Leave empty unless the center is a free space.
            // Example: freeCells: [12]
            freeCells: [],

            // Show the temporary grid outlines while aligning the card.
            // Set to false once the outlines line up.
            showGrid: true,

            // We'll fill in the actual goal wording after inspecting
            // the board image. These are temporary labels.
            goals: Array.from(
                { length: 25 },
                (_, index) => `Goal ${index + 1}`
            )
        },

        ava: {
            name: "Ava",
            ready: true,

            image: "https://user54606.na.imgto.link/public/20261227/5b018c6dab51e1f63634ccae-img11.avif",

            grid: {
                left: 0,
                top: 0,
                width: 100,
                height: 100
            },

            freeCells: [],

            showGrid: true,

            goals: Array.from(
                { length: 25 },
                (_, index) => `Goal ${index + 1}`
            )
        },

        laci: {
            name: "Laci",
            ready: false,

            image: "",

            grid: {
                left: 0,
                top: 0,
                width: 100,
                height: 100
            },

            freeCells: [],

            showGrid: true,

            goals: Array.from(
                { length: 25 },
                (_, index) => `Goal ${index + 1}`
            )
        }
    }
};

