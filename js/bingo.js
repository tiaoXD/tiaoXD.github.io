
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
    grid.style.transform = `rotate(${gridPosition.rotation ?? 0}deg)`;
    grid.style.transformOrigin = "center center";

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

    // Fetch with automatic retries for temporary network/server errors.
    async function fetchWithRetry(url, options = {}, retries = 2) {
        let lastError;

        for (let attempt = 0; attempt <= retries; attempt++) {
            try {
                const response = await fetch(url, options);

                if (response.status >= 500 && attempt < retries) {
                    await new Promise(resolve =>
                        setTimeout(resolve, 500 * (attempt + 1))
                    );
                    continue;
                }

                return response;
            } catch (error) {
                lastError = error;

                if (attempt < retries) {
                    await new Promise(resolve =>
                        setTimeout(resolve, 500 * (attempt + 1))
                    );
                }
            }
        }

        throw new Error(
            "Network connection failed. Please try again."
        );
    }

    async function readResponse(response) {
        const result = await response.json().catch(() => ({}));

        if (!response.ok) {
            throw new Error(
                result.error || `Server error (${response.status}).`
            );
        }

        return result;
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
        const effectiveCompleted = new Set([
            ...completedGoals,
            ...freeCells
        ]);

        const lines = [];

        for (let row = 0; row < 5; row++) {
            lines.push(
                Array.from({ length: 5 }, (_, col) => row * 5 + col)
            );
        }

        for (let col = 0; col < 5; col++) {
            lines.push(
                Array.from({ length: 5 }, (_, row) => row * 5 + col)
            );
        }

        lines.push([0, 6, 12, 18, 24]);
        lines.push([4, 8, 12, 16, 20]);

        const completedLines = lines.filter(line =>
            line.every(goalId => effectiveCompleted.has(goalId))
        ).length;

        const blackout = Array.from(
            { length: 25 },
            (_, goalId) => goalId
        ).every(goalId => effectiveCompleted.has(goalId));

        return {
            completedGoals: completedGoals.size,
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

    async function saveGoal(goalId, completed) {
        if (!apiBase || apiBase.includes("YOUR-WORKER-URL")) {
            throw new Error("Your Cloudflare Worker URL is missing.");
        }

        const response = await fetchWithRetry(
            `${apiBase}/api/progress/${player}/${goalId}`,
            {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ completed })
            }
        );

        return await readResponse(response);
    }

    async function toggleGoal(goalId) {
        if (pendingGoals.has(goalId) || freeCells.has(goalId)) {
            return;
        }

        const wasComplete = completedGoals.has(goalId);
        const nextState = !wasComplete;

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
            const response = await fetchWithRetry(
                `${apiBase}/api/progress/${player}`,
                { cache: "no-store" }
            );

            const data = await readResponse(response);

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
