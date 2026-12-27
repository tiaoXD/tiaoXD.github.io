
(() => {
    const config = window.BINGO_CONFIG;
    const apiBase = (config?.apiBase || "").replace(/\/+$/, "");

    // Original order is used only when scores are completely tied.
    const originalOrder = ["laci", "ava", "jackson"];

    function calculateMetrics(completedIds, freeCells = []) {
        const completed = new Set(completedIds);
        const free = new Set(freeCells);

        const effective = new Set([
            ...completed,
            ...free
        ]);

        const lines = [];

        // Rows.
        for (let row = 0; row < 5; row++) {
            lines.push(
                Array.from({ length: 5 }, (_, col) => row * 5 + col)
            );
        }

        // Columns.
        for (let col = 0; col < 5; col++) {
            lines.push(
                Array.from({ length: 5 }, (_, row) => row * 5 + col)
            );
        }

        // Diagonals.
        lines.push([0, 6, 12, 18, 24]);
        lines.push([4, 8, 12, 16, 20]);

        const bingoLines = lines.filter(line =>
            line.every(id => effective.has(id))
        ).length;

        const blackout = Array.from(
            { length: 25 },
            (_, id) => id
        ).every(id => effective.has(id));

        const completedGoals = [...completed].filter(
            id => !free.has(id)
        ).length;

        return {
            completedGoals,
            bingoLines,
            blackout
        };
    }

    function setText(selector, value) {
        document.querySelectorAll(selector).forEach(element => {
            element.textContent = String(value);
        });
    }

    function updateHomepage(players) {
        let totalCompleted = 0;
        let totalBingoLines = 0;
        let totalBlackouts = 0;

        const rankings = [];

        // Calculate everyone's scores.
        for (const player of originalOrder) {
            const board = config.boards[player];
            const ids = players[player] || [];

            const metrics = calculateMetrics(
                ids,
                board?.freeCells || []
            );

            totalCompleted += metrics.completedGoals;
            totalBingoLines += metrics.bingoLines;

            if (metrics.blackout) {
                totalBlackouts++;
            }

            rankings.push({
                player,
                metrics,
                element: document.querySelector(
                    `[data-player-card="${player}"]`
                )
            });
        }

        // Sort by goals, then bingo lines, then blackout.
        rankings.sort((a, b) => {
            if (b.metrics.completedGoals !== a.metrics.completedGoals) {
                return b.metrics.completedGoals - a.metrics.completedGoals;
            }

            if (b.metrics.bingoLines !== a.metrics.bingoLines) {
                return b.metrics.bingoLines - a.metrics.bingoLines;
            }

            if (b.metrics.blackout !== a.metrics.blackout) {
                return Number(b.metrics.blackout) -
                       Number(a.metrics.blackout);
            }

            return originalOrder.indexOf(a.player) -
                   originalOrder.indexOf(b.player);
        });

        // Rearrange the actual leaderboard elements.
        const leaderboard = document.getElementById("leaderboard");

        if (leaderboard) {
            rankings.forEach((entry, index) => {
                if (!entry.element) return;

                // Move the player into their new position.
                leaderboard.appendChild(entry.element);

                // Update their ranking number.
                const rank = entry.element.querySelector(".rank");

                if (rank) {
                    rank.textContent = String(index + 1).padStart(2, "0");
                }

                // Update their score.
                const completedElement = entry.element.querySelector(
                    "[data-player-completed]"
                );

                const linesElement = entry.element.querySelector(
                    "[data-player-lines]"
                );

                const blackoutElement = entry.element.querySelector(
                    "[data-player-blackout]"
                );

                if (completedElement) {
                    completedElement.textContent =
                        entry.metrics.completedGoals;
                }

                if (linesElement) {
                    linesElement.textContent =
                        entry.metrics.bingoLines;
                }

                if (blackoutElement) {
                    blackoutElement.textContent =
                        entry.metrics.blackout ? "Yes!" : "No";
                }
            });
        }

        // Update overall dashboard statistics.
        setText("[data-dashboard-total]", totalCompleted);
        setText("[data-dashboard-lines]", totalBingoLines);
        setText("[data-dashboard-blackouts]", totalBlackouts);
    }

    async function refreshDashboard() {
        if (!apiBase || apiBase.includes("YOUR-WORKER-URL")) {
            return;
        }

        try {
            const response = await fetch(
                `${apiBase}/api/dashboard`,
                { cache: "no-store" }
            );

            if (!response.ok) {
                throw new Error("Could not load dashboard progress.");
            }

            const data = await response.json();

            updateHomepage(data.players || {});
        } catch (error) {
            console.error("Dashboard sync failed:", error);
        }
    }

    // Initial load.
    refreshDashboard();

    // Refresh shared progress every 15 seconds.
    setInterval(
        refreshDashboard,
        config.refreshIntervalMs || 15000
    );
})();
