
(() => {
    const config = window.BINGO_CONFIG;
    const apiBase = (config?.apiBase || "").replace(/\/+$/, "");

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

        for (const player of ["jackson", "laci", "ava"]) {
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

            // Update any player section marked with data-player-card.
            const playerSection = document.querySelector(
                `[data-player-card="${player}"]`
            );

            if (playerSection) {
                const completedElement = playerSection.querySelector(
                    "[data-player-completed]"
                );

                const linesElement = playerSection.querySelector(
                    "[data-player-lines]"
                );

                const blackoutElement = playerSection.querySelector(
                    "[data-player-blackout]"
                );

                if (completedElement) {
                    completedElement.textContent =
                        `${metrics.completedGoals}/${25 - (board?.freeCells?.length || 0)}`;
                }

                if (linesElement) {
                    linesElement.textContent =
                        String(metrics.bingoLines);
                }

                if (blackoutElement) {
                    blackoutElement.textContent =
                        metrics.blackout ? "Yes!" : "No";
                }
            }
        }

        // These update the homepage wherever you add the matching attributes.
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

    refreshDashboard();

    // Refresh shared totals every 15 seconds.
    setInterval(refreshDashboard, config.refreshIntervalMs || 15000);
})();

