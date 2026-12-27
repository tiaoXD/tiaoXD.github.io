
(() => {
    const config = window.BINGO_CONFIG;
    const apiBase = (config?.apiBase || "").replace(/\/+$/, "");

    const originalOrder = ["laci", "ava", "jackson"];

    const TOTAL_BINGO_LINES = 36;
    const TOTAL_BLACKOUTS = 3;

    function calculateMetrics(completedIds, freeCells = []) {
        const completed = new Set(completedIds);
        const free = new Set(freeCells);

        const effective = new Set([...completed, ...free]);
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

    function setBar(id, percentage) {
        const bar = document.getElementById(id);

        if (bar) {
            bar.style.width = `${Math.min(100, Math.max(0, percentage))}%`;
        }
    }

    function updateHomepage(players) {
        let totalCompleted = 0;
        let totalBingoLines = 0;
        let totalBlackouts = 0;

        const rankings = [];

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

        // Sort leaderboard.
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

        const leaderboard = document.getElementById("leaderboard");

        if (leaderboard) {
            rankings.forEach((entry, index) => {
                if (!entry.element) return;

                leaderboard.appendChild(entry.element);

                const rank = entry.element.querySelector(".rank");

                if (rank) {
                    rank.textContent = String(index + 1).padStart(2, "0");
                }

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
                        `${entry.metrics.completedGoals}/${25 - (config.boards[entry.player]?.freeCells?.length || 0)}`;
                }

                if (linesElement) {
                    linesElement.textContent = entry.metrics.bingoLines;
                }

                if (blackoutElement) {
                    blackoutElement.textContent =
                        entry.metrics.blackout ? "Yes!" : "No";
                }
            });
        }

        // Overall statistics.
        setText("[data-dashboard-total]", totalCompleted);
        setText("[data-dashboard-lines]", `${totalBingoLines}/${TOTAL_BINGO_LINES}`);
        setText("[data-dashboard-blackouts]", `${totalBlackouts}/${TOTAL_BLACKOUTS}`);

        // Calculate progress bar percentages.
        const bingoPercentage =
            (totalBingoLines / TOTAL_BINGO_LINES) * 100;

        const blackoutPercentage =
            (totalBlackouts / TOTAL_BLACKOUTS) * 100;

        setBar("bingoBar", bingoPercentage);
        setBar("blackoutBar", blackoutPercentage);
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

    setInterval(
        refreshDashboard,
        config.refreshIntervalMs || 15000
    );
})();
