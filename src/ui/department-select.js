import OperationsDepartment from '../departments/operations.js';

/* =========================================================
   WAREHOUSE JOBZ SIMULATOR
   Department & Mission Selection
   src/ui/department-select.js
   ========================================================= */

import {
    APP_NAME,
    getDepartments,
    getDepartment,
    getMission,
    getDifficulty
} from '../departments/registry.js';

import PickingDepartment
    from '../departments/picking.js';

function createElement(
    tag,
    text,
    className
) {

    const node =
        document.createElement(tag);

    if (text !== undefined) {
        node.textContent = text;
    }

    if (className) {
        node.className = className;
    }

    return node;
}

export class DepartmentSelect {

    constructor(options = {}) {

        this.options = {
            onForklift: null,
            onLeaderboard: null,
            onProfile: null,
            onComplete: null,
            onOpen: null,
            onClose: null,
            ...options
        };

        this.root = null;

        this.activeDepartment = null;

        this.selectedDepartment = null;

        this.previousFocus = null;

        this.isOpen = false;

        this.boundKeydown =
            this.handleKeydown.bind(this);
    }

    open(departmentId = null) {

        if (this.isOpen) return;

        this.injectStyles();

        this.previousFocus =
            document.activeElement;

        this.root = createElement(
            'dialog',
            undefined,
            'wj-department-overlay'
        );

        this.root.setAttribute(
            'aria-label',
            'Warehouse department selection'
        );

        this.root.addEventListener(
            'cancel',
            event => {

                event.preventDefault();

                this.close();
            }
        );

        document.body.appendChild(this.root);

        this.isOpen = true;

        this.selectedDepartment = getDepartment(departmentId)?.available ? departmentId : null;

        this.render();

        this.root.showModal();

        document.addEventListener(
            'keydown',
            this.boundKeydown
        );

        this.options.onOpen?.();
    }

    handleKeydown(event) {

        if (
            event.key === 'Escape' &&
            this.isOpen
        ) {

            event.preventDefault();

            if (this.selectedDepartment) {

                this.selectedDepartment = null;

                this.render();

            } else {

                this.close();
            }
        }
    }

    close({ notify = true } = {}) {

        this.isOpen = false;

        document.removeEventListener(
            'keydown',
            this.boundKeydown
        );

        if (this.root?.open) {
            this.root.close();
        }

        this.root?.remove();

        this.root = null;

        if (notify) this.previousFocus?.focus?.({ preventScroll: true });

        if (notify) {
            this.options.onClose?.();
        }
    }

    button(
        text,
        callback,
        className = ''
    ) {

        const button = createElement(
            'button',
            text,
            `wj-dept-button ${className}`
        );

        button.type = 'button';

        button.addEventListener(
            'click',
            event => {
                event.preventDefault();
                event.stopPropagation();
                try { Promise.resolve(callback()).catch(error => {
                    console.error('Department action failed', error);
                    this.showError(error.message || 'Unable to complete action.');
                }); } catch (error) { console.error(error); this.showError(error.message || 'Unable to complete action.'); }
            }
        );

        return button;
    }

    render() {

        if (!this.root) return;

        this.root.replaceChildren();

        const shell = createElement(
            'div',
            undefined,
            'wj-dept-shell'
        );

        const header = createElement(
            'header',
            undefined,
            'wj-dept-header'
        );

        const brand = createElement(
            'div',
            undefined,
            'wj-dept-brand'
        );

        brand.append(
            createElement(
                'strong',
                'WAREHOUSE JOBZ'
            ),

            createElement(
                'small',
                'SIMULATOR'
            )
        );

        header.append(
            brand,

            this.button(
                '✕',
                () => this.close(),
                'secondary'
            )
        );

        shell.append(header);

        if (this.selectedDepartment) {

            this.renderMissions(shell);

        } else {

            this.renderDepartments(shell);
        }

        this.root.append(shell);
        this.root.scrollTop = 0;
    }

    renderDepartments(shell) {

        const hero = createElement(
            'div',
            undefined,
            'wj-dept-hero'
        );

        hero.append(
            createElement(
                'small',
                'YOUR WAREHOUSE CAREER STARTS HERE'
            ),

            createElement(
                'h1',
                'CHOOSE YOUR DEPARTMENT'
            ),

            createElement(
                'p',
                'Build your skills. Complete missions. Earn XP. Climb the rankings.'
            )
        );

        shell.append(hero);

        const navigation = createElement(
            'div',
            undefined,
            'wj-dept-nav'
        );

        if (this.options.onLeaderboard) {

            navigation.append(
                this.button(
                    '🏆 Leaderboard',

                    () => {

                        this.close({
                            notify: false
                        });

                        this.options
                            .onLeaderboard();
                    }
                )
            );
        }

        if (this.options.onProfile) {

            navigation.append(
                this.button(
                    '👤 Player Profile',

                    () => {

                        this.close({
                            notify: false
                        });

                        this.options
                            .onProfile();
                    }
                )
            );
        }

        if (navigation.childElementCount) {
            shell.append(navigation);
        }

        const grid = createElement(
            'div',
            undefined,
            'wj-dept-grid'
        );

        for (const department of
            getDepartments()
        ) {

            const card = createElement(
                'button',
                undefined,
                'wj-dept-card'
            );

            card.type = 'button';

            card.style.setProperty(
                '--department-color',
                department.color
            );

            if (!department.available) {
                card.disabled = true;
            }

            card.append(
                createElement(
                    'span',
                    department.icon,
                    'wj-dept-icon'
                ),

                createElement(
                    'small',
                    department.category
                ),

                createElement(
                    'h2',
                    department.name
                ),

                createElement(
                    'p',
                    department.description
                ),

                createElement(
                    'span',

                    department.available
                        ? 'PLAY NOW'
                        : 'COMING SOON',

                    department.available

                        ? 'wj-dept-status available'

                        : 'wj-dept-status'
                )
            );

            card.addEventListener(
                'click',
                () => {

                    this.selectedDepartment =
                        department.id;

                    this.render();
                }
            );

            grid.append(card);
        }

        shell.append(grid);

        const footer = createElement(
            'footer',
            undefined,
            'wj-dept-footer'
        );

        footer.append(
            createElement(
                'strong',
                'PLAY. TRAIN. RANK. GET DISCOVERED.'
            ),

            createElement(
                'small',
                `${APP_NAME} • Simulation-based learning`
            )
        );

        shell.append(footer);
    }

    renderMissions(shell) {

        const department = getDepartment(
            this.selectedDepartment
        );

        if (!department) {

            this.selectedDepartment = null;

            this.render();

            return;
        }

        shell.append(
            this.button(
                '← All departments',

                () => {

                    this.selectedDepartment =
                        null;

                    this.render();
                },

                'secondary'
            )
        );

        const hero = createElement(
            'div',
            undefined,
            'wj-dept-hero'
        );

        hero.append(
            createElement(
                'span',
                department.icon,
                'wj-dept-icon'
            ),

            createElement(
                'h1',
                department.name
            ),

            createElement(
                'p',
                department.description
            )
        );

        shell.append(hero);

        const skills = createElement(
            'div',
            undefined,
            'wj-dept-skills'
        );

        for (const skill of
            department.skills
        ) {

            skills.append(
                createElement(
                    'span',
                    skill
                )
            );
        }

        shell.append(skills);

        shell.append(
            createElement(
                'h2',
                'SELECT YOUR MISSION'
            )
        );

        const missions = createElement(
            'div',
            undefined,
            'wj-dept-missions'
        );

        for (const mission of
            department.missions
        ) {

            const difficulty =
                getDifficulty(
                    mission.difficulty
                );

            const card = createElement(
                'div',
                undefined,
                'wj-dept-mission'
            );

            card.append(
                createElement(
                    'small',
                    difficulty.name
                ),

                createElement(
                    'h3',
                    mission.name
                ),

                createElement(
                    'p',
                    mission.description
                )
            );

            if (mission.orders || mission.tasks) {

                card.append(
                    createElement(
                        'p',

                        `${mission.orders || mission.tasks} ${mission.orders ? "pick lines" : "tasks"} • ${
                            Math.ceil(
                                mission.targetSeconds / 60
                            )
                        } min target`
                    )
                );
            }

            const launchButton =
                this.button(

                    mission.ranked

                        ? '🏆 START CHALLENGE'

                        : 'START MISSION',

                    () => this.launch(
                        department.id,
                        mission.id
                    ),

                    'primary'
                );

            launchButton.disabled =
                !mission.available;

            card.append(launchButton);

            missions.append(card);
        }

        shell.append(missions);
    }

    async launch(
        departmentId,
        missionId
    ) {

        const department =
            getDepartment(departmentId);

        const mission = getMission(
            departmentId,
            missionId
        );

        if (
            !department?.available ||
            !mission?.available
        ) {
            return;
        }

        if (departmentId === 'forklift') {

            if (!this.options.onForklift) {

                this.showError(
                    'Forklift game connection is not configured.'
                );

                return;
            }

            this.close({
                notify: false
            });

            try {

                await this.options.onForklift(
                    mission.mode || 'shift'
                );

            } catch (error) {

                this.open();

                this.showError(
                    error.message ||
                    'Unable to start forklift mission.'
                );
            }

            return;
        }

        if (departmentId === 'picking') {

            try {

                this.activeDepartment?.dispose();

                // Fixed seed per mission for comparable
                // practice scenarios. Production ranked
                // seeds should be issued by the server.
                const seeds = {
                    'picking-training': 2026,
                    'perfect-pick': 2027,
                    'peak-season': 2028,
                    'picking-championship': 2029
                };

                this.activeDepartment =
                    new PickingDepartment({

                        missionId,

                        seed:
                            seeds[missionId] ||
                            2026,

                        onComplete: result => {

                            return this.options
                                .onComplete?.(
                                    result
                                );
                        },

                        onExit: () => {

                            this.activeDepartment =
                                null;

                            this.open();
                        }
                    });

                this.close({
                    notify: false
                });

                this.activeDepartment.mount(
                    document.body
                );

            } catch (error) {

                this.activeDepartment?.dispose();

                this.activeDepartment = null;

                this.open();

                this.showError(
                    error.message ||
                    'Unable to start picking mission.'
                );
            }
        } else {
            try {
                this.activeDepartment?.dispose();
                this.activeDepartment = new OperationsDepartment({departmentId, missionId,
                    onComplete: result => this.options.onComplete?.(result),
                    onExit: () => { this.activeDepartment = null; this.open(departmentId); }
                });
                this.close({notify:false});
                this.activeDepartment.mount(document.body);
            } catch(error) {
                this.activeDepartment?.dispose(); this.activeDepartment=null;
                this.open(departmentId); this.showError(error.message || "Unable to start mission.");
                console.error("Operations launch failed", error);
            }
        }
    }

    showError(message) {

        if (!this.root) return;

        const error = createElement(
            'div',
            message,
            'wj-dept-error'
        );

        error.setAttribute(
            'role',
            'alert'
        );

        this.root.prepend(error);
        this.root.scrollTop = 0;
        error.scrollIntoView({block: "nearest"});
    }

    dispose() {

        this.activeDepartment?.dispose();

        this.activeDepartment = null;

        this.close({
            notify: false
        });
    }

    injectStyles() {

        if (
            document.getElementById(
                'wj-department-styles'
            )
        ) return;

        const style =
            createElement('style');

        style.id = 'wj-department-styles';

        style.textContent = `
            .wj-department-overlay {
                position: fixed;
                inset: 0;
                width: 100%;
                max-width: none;
                height: 100%;
                max-height: none;
                margin: 0;
                padding: 24px;
                border: 0;
                overflow-y: auto;
                background: #10151c;
                color: #f8fafc;
                font-family: system-ui, sans-serif;
                box-sizing: border-box;
                overscroll-behavior: contain;
                pointer-events: auto;
                touch-action: pan-y;
            }

            .wj-department-overlay::backdrop {
                background: #10151c;
            }

            .wj-department-overlay * {
                box-sizing: border-box;
            }

            .wj-dept-shell {
                max-width: 1180px;
                margin: auto;
            }

            .wj-dept-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 16px;
                padding-bottom: 20px;
                border-bottom: 1px solid #303b4a;
            }

            .wj-dept-brand strong {
                color: #facc15;
                display: block;
                font-size: 22px;
                font-weight: 900;
                letter-spacing: -1px;
            }

            .wj-dept-brand small {
                color: #aab4c4;
                letter-spacing: 5px;
                font-size: 10px;
            }

            .wj-dept-hero {
                padding: 32px 0 24px;
            }

            .wj-dept-hero h1 {
                font-size: clamp(
                    30px, 6vw, 56px
                );
                line-height: 1.05;
                letter-spacing: -1.5px;
                margin: 12px 0;
                color: #facc15;
            }

            .wj-dept-hero small {
                color: #aab4c4;
                font-size: 11px;
                letter-spacing: 1.5px;
            }

            .wj-dept-hero p {
                color: #aab4c4;
                max-width: 620px;
                line-height: 1.6;
            }

            .wj-dept-nav {
                display: flex;
                gap: 12px;
                flex-wrap: wrap;
                margin-bottom: 24px;
            }

            .wj-dept-grid {
                display: grid;
                grid-template-columns:
                    repeat(3, minmax(0, 1fr));
                gap: 16px;
            }

            .wj-dept-card {
                display: flex;
                flex-direction: column;
                align-items: flex-start;
                text-align: left;
                padding: 22px;
                background: #202936;
                color: white;
                border: 1px solid #344052;
                border-top: 3px solid
                    var(--department-color);
                border-radius: 18px;
                cursor: pointer;
                min-width: 0;
                transition:
                    transform .15s,
                    border-color .15s;
                touch-action: manipulation;
            }

            .wj-dept-card:not(:disabled):hover {
                border-color:
                    var(--department-color);
                transform: translateY(-3px);
            }

            .wj-dept-card:disabled {
                opacity: .55;
                cursor: default;
            }

            .wj-dept-icon {
                display: block;
                font-size: 38px;
                margin-bottom: 14px;
            }

            .wj-dept-card small {
                color: #aab4c4;
                text-transform: uppercase;
                font-size: 10px;
                letter-spacing: 1px;
            }

            .wj-dept-card h2 {
                font-size: 19px;
                margin: 10px 0;
            }

            .wj-dept-card p {
                color: #aab4c4;
                font-size: 13px;
                line-height: 1.5;
                margin-bottom: 22px;
            }

            .wj-dept-status {
                color: #9ca3af;
                font-size: 11px;
                font-weight: 800;
                margin-top: auto;
            }

            .wj-dept-status.available {
                color: #4ade80;
            }

            .wj-dept-button {
                background: #263141;
                color: #f8fafc;
                border: 1px solid #405069;
                border-radius: 12px;
                padding: 12px 18px;
                min-height: 48px;
                font-size: 14px;
                font-weight: 700;
                cursor: pointer;
                touch-action: manipulation;
            }

            .wj-dept-button:focus-visible,
            .wj-dept-card:focus-visible {
                outline: 3px solid #facc15;
                outline-offset: 3px;
            }

            .wj-dept-button.primary {
                background: #facc15;
                color: #111827;
                border-color: #facc15;
                width: 100%;
            }

            .wj-dept-button.secondary {
                background: transparent;
            }

            .wj-dept-skills {
                display: flex;
                gap: 8px;
                flex-wrap: wrap;
                margin-bottom: 30px;
            }

            .wj-dept-skills span {
                background: #263141;
                color: #dbeafe;
                padding: 8px 12px;
                border-radius: 20px;
                font-size: 12px;
            }

            .wj-dept-missions {
                display: grid;
                grid-template-columns:
                    repeat(2, minmax(0, 1fr));
                gap: 16px;
            }

            .wj-dept-mission {
                display: flex;
                flex-direction: column;
                background: #202936;
                border: 1px solid #344052;
                border-radius: 16px;
                padding: 22px;
            }

            .wj-dept-mission small {
                color: #facc15;
                font-weight: 700;
            }

            .wj-dept-mission h3 {
                font-size: 23px;
                margin: 12px 0;
            }

            .wj-dept-mission p {
                color: #aab4c4;
                line-height: 1.5;
            }

            .wj-dept-button:not(:disabled) { pointer-events: auto; cursor: pointer; touch-action: manipulation; }

            .wj-dept-mission button {
                margin-top: auto;
            }

            .wj-dept-footer {
                display: flex;
                flex-direction: column;
                align-items: center;
                gap: 10px;
                text-align: center;
                padding: 32px 0;
                color: #facc15;
            }

            .wj-dept-footer small {
                color: #aab4c4;
            }

            .wj-dept-error {
                background: #7f1d1d;
                color: #fecaca;
                padding: 14px;
                border-radius: 12px;
            }

            @media (max-width: 800px) {

                .wj-dept-grid {
                    grid-template-columns:
                        repeat(2, minmax(0, 1fr));
                }
            }

            @media (max-width: 520px) {

                .wj-department-overlay {
                    padding: 14px;
                    padding-top: max(
                        14px,
                        env(safe-area-inset-top)
                    );
                    padding-bottom: max(
                        14px,
                        env(safe-area-inset-bottom)
                    );
                }

                .wj-dept-grid {
                    gap: 10px;
                }

                .wj-dept-card {
                    padding: 14px;
                    border-radius: 12px;
                }

                .wj-dept-card h2 {
                    font-size: 16px;
                }

                .wj-dept-card p {
                    font-size: 12px;
                }

                .wj-dept-missions {
                    grid-template-columns: 1fr;
                }

                .wj-dept-icon {
                    font-size: 30px;
                }
            }

            @media (prefers-reduced-motion: reduce) {

                .wj-dept-card {
                    transition: none;
                }

                .wj-dept-card:not(:disabled):hover {
                    transform: none;
                }
            }
        `;

        document.head.appendChild(style);
    }
}

export default DepartmentSelect;
