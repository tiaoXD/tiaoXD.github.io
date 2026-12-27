
(() => {
    const config = window.BINGO_CONFIG;

    const params = new URLSearchParams(window.location.search);
    const player = (params.get("player") || "").toLowerCase();

    const board = config?.boards?.[player];

    const playerName = document.getElementById("player-name");
    const cardContent = document.getElementById("card-content");
    const comingSoon = document.getElementById("coming-soon");

    const image = document.getElementById("board-image");
    const grid = document.getElementById("goal-grid");
    const status = document.getElementById("status");

    const completedCount = document.getElementById("completed-count");
    const bingoCount = document.getElementById("bingo-count");
    const blackoutStatus = document.getElementById("blackout-status");

    if (!board) {
        playerName.textContent = "Card not found";
        status.textContent = "Go back and choose a valid bingo card.";
        return;
    }

    document.title = `${board.name} | 2027 Goals Bingo`;
    playerName.textContent = `${board.name}'s Bingo`;

    if (!board.ready || !board.image) {
        cardContent.hidden = true;
        comingSoon.hidden = false;
        return;
    }

    const apiBase = (config.apiBase || "").replace(/\/+$/, "");
    const pinStorageKey = `bingo-pin-${player}`;

    const freeCells = new Set(board.freeCells || []);
    const completedGoals = new Set();
    const pendingGoals = new Set();

    const goalButtons = [];

    const gridPosition = board.grid || {
        left: 0,
        top: 0,
        width: 100,
        height: 100
    };

    grid.style.left = `${gridPosition.left}%`;
    grid.style.top = `${gridPosition.top}%`;
    grid.style.width = `${gridPosition.width}%`;
    grid.style.height = `${gridPosition.height}%`;

    if (board.showGrid) {
        grid.classList.add("debug");
    }

    image.src = board.image;
    image.alt = `${board.name}'s 2027 bingo card`;

    image.addEventListener("error", () => {
        setStatus("The board image could not be loaded. Check its image URL.");
    });

    function setStatus(message) {
        status.textContent = message;
    }

    function getGoalLabel(goalId) {
        if (freeCells.has(goalId)) {
            return "FREE SPACE";
        }

        const label = board.goals?.[goalId];

        if (typeof label === "string" && label.trim()) {
            return label;
        }

        return `Goal ${goalId + 1}`;
    }

    function createGoalButtons() {
        for (let goalId = 0; goalId < 25; goalId++) {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "goal-hitbox";
            button.dataset.goalId = String(goalId);

            const isFree = freeCells.has(goalId);

            button.setAttribute(
                "aria-label",
                isFree
                    ? "Free space"
                    : `${getGoalLabel(goalId)}. Click to mark complete.`
            );

            const tooltip = document.createElement("span");
            tooltip.className = "goal-tooltip";
            tooltip.textContent = getGoalLabel(goalId);

            button.appendChild(tooltip);

            if (isFree) {
                button.classList.add("is-free");
                button.disabled = true;
            } else {
                button.addEventListener("click", () => {
                    toggleGoal(goalId);
                });
            }

            grid.appendChild(button);
            goalButtons.push(button);
        }
    }

    function getMetrics() {
        // Free cells count toward bingo lines but not completed goals.
        const effectiveCompleted = new Set([
            ...completedGoals,
            ...freeCells
        ]);

        const lines = [];

        // Five horizontal rows.
        for (let row = 0; row < 5; row++) {
            lines.push(
                Array.from({ length: 5 }, (_, col) => row * 5 + col)
            );
        }

        // Five vertical columns.
        for (let col = 0; col < 5; col++) {
            lines.push(
                Array.from({ length: 5 }, (_, row) => row * 5 + col)
            );
        }

        // Top-left to bottom-right diagonal.
        lines.push([0, 6, 12, 18, 24]);

        // Top-right to bottom-left diagonal.
        lines.push([4, 8, 12, 16, 20]);

        const completedLines = lines.filter(line =>
            line.every(goalId => effectiveCompleted.has(goalId))
        ).length;

        const blackout = Array.from(
            { length: 25 },
            (_, goalId) => goalId
        ).every(goalId => effectiveCompleted.has(goalId));

        return {
            completedGoals: [...completedGoals].filter(
                goalId => !freeCells.has(goalId)
            ).length,
            bingoLines: completedLines,
            blackout
        };
    }

    function render() {
        for (let goalId = 0; goalId < 25; goalId++) {
            const button = goalButtons[goalId];

            const isComplete = completedGoals.has(goalId);
            const isFree = freeCells.has(goalId);
            const isPending = pendingGoals.has(goalId);

            button.classList.toggle("is-complete", isComplete);
            button.classList.toggle("is-free", isFree);

            button.disabled = isFree || isPending;

            button.setAttribute(
                "aria-pressed",
                String(isComplete || isFree)
            );
        }

        const metrics = getMetrics();

        completedCount.textContent = `${metrics.completedGoals}/${
            25 - freeCells.size
        }`;

        bingoCount.textContent = String(metrics.bingoLines);
        blackoutStatus.textContent = metrics.blackout ? "Yes!" : "No";
    }

    async function getPin() {
        let pin = sessionStorage.getItem(pinStorageKey);

        if (!pin) {
            pin = window.prompt(
                `Enter ${board.name}'s private passphrase to update this card.`
            );

            if (pin === null || !pin.trim()) {
                throw new Error("No passphrase entered. Nothing was saved.");
            }

            pin = pin.trim();
            sessionStorage.setItem(pinStorageKey, pin);
        }

        return pin;
    }

    async function saveGoal(goalId, completed) {
        if (!apiBase || apiBase.includes("YOUR-WORKER-URL")) {
            throw new Error(
                "Set your Cloudflare Worker URL in js/cards.js first."
            );
        }

        // One retry is allowed if the saved passphrase was incorrect.
        for (let attempt = 0; attempt < 2; attempt++) {
            const pin = await getPin();

            const response = await fetch(
                `${apiBase}/api/progress/${player}/${goalId}`,
                {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json",
                        "X-Player-Pin": pin
                    },
                    body: JSON.stringify({ completed })
                }
            );

            const result = await response.json().catch(() => ({}));

            if (response.status === 401 && attempt === 0) {
                sessionStorage.removeItem(pinStorageKey);
                continue;
            }

            if (!response.ok) {
                throw new Error(result.error || "Could not save progress.");
            }

            return result;
        }

        throw new Error("Could not verify the passphrase.");
    }

    async function toggleGoal(goalId) {
        if (pendingGoals.has(goalId) || freeCells.has(goalId)) {
            return;
        }

        const wasComplete = completedGoals.has(goalId);
        const nextState = !wasComplete;

        // Show the change immediately.
        if (nextState) {
            completedGoals.add(goalId);
        } else {
            completedGoals.delete(goalId);
        }

        pendingGoals.add(goalId);
        render();

        setStatus("Saving progress...");

        try {
            await saveGoal(goalId, nextState);

            setStatus(
                nextState
                    ? "Goal completed and saved!"
                    : "Goal unchecked and saved!"
            );
        } catch (error) {
            // Undo the optimistic change if saving failed.
            if (nextState) {
                completedGoals.delete(goalId);
            } else {
                completedGoals.add(goalId);
            }

            setStatus(error.message);
        } finally {
            pendingGoals.delete(goalId);
            render();
        }
    }

    async function loadProgress() {
        if (!apiBase || apiBase.includes("YOUR-WORKER-URL")) {
            setStatus("Add your Worker URL in js/cards.js to enable saving.");
            render();
            return;
        }

        try {
            const response = await fetch(
                `${apiBase}/api/progress/${player}`,
                { cache: "no-store" }
            );

            if (!response.ok) {
                throw new Error("Could not load saved progress.");
            }

            const data = await response.json();

            completedGoals.clear();

            for (const goalId of data.completedGoalIds || []) {
                const id = Number(goalId);

                if (
                    Number.isInteger(id) &&
                    id >= 0 &&
                    id <= 24 &&
                    !freeCells.has(id)
                ) {
                    completedGoals.add(id);
                }
            }

            render();
            setStatus("Progress loaded and synced.");
        } catch (error) {
            setStatus(error.message);
        }
    }

    createGoalButtons();
    render();

    image.addEventListener("load", () => {
        setStatus("Board loaded.");
    });

    loadProgress();

    // Check for updates made on other devices.
    setInterval(() => {
        if (pendingGoals.size === 0) {
            loadProgress();
        }
    }, config.refreshIntervalMs || 15000);
})();

