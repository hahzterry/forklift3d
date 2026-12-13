
/* =========================================================
   WAREHOUSE JOBZ SIMULATOR
   Universal Leaderboard & Skills Passport
   src/ui/leaderboard.js
   ========================================================= */

import * as api from '../services/supabase.js';

import {
    getDepartments,
    getDepartment,
    getMissions
} from '../departments/registry.js';

const node = (
    tag,
    text = '',
    cls = ''
) => {

    const element =
        document.createElement(tag);

    element.textContent = text;

    if (cls) {
        element.className = cls;
    }

    return element;
};

const number = value =>
    Number(value || 0).toLocaleString();

const locationText = profile =>
    [
        profile.city,
        profile.region,
        profile.country
    ].filter(Boolean).join(', ');

const errorText = error =>
    error?.message ||
    'Something went wrong. Please try again.';

export class Leaderboard {

    constructor(root, options = {}) {

        this.options = options;

        this.seq = 0;

        this.department = 'forklift';

        this.filter = 'global';

        this.mission = '';

        this.legacy = false;

        this.previousFocus = null;

        this.injectStyles();

        this.dialog = node(
            'dialog',
            '',
            'wj-leaderboard-v2'
        );

        this.dialog.setAttribute(
            'aria-label',
            'Warehouse Jobz Leaderboard'
        );

        (root || document.body)
            .append(this.dialog);

        this.dialog.addEventListener(
            'cancel',
            event => {

                event.preventDefault();

                this.close();
            }
        );
    }

    get isOpen() {

        return this.dialog.open;
    }

    button(label, callback, cls = '') {

        const button = node(
            'button',
            label,
            `wj-lb-button ${cls}`
        );

        button.type = 'button';

        button.addEventListener(
            'click',
            async () => {

                try {

                    await callback();

                } catch (error) {

                    this.showNotice(
                        errorText(error),
                        true
                    );
                }
            }
        );

        return button;
    }

    show(title, subtitle = '') {

        this.seq++;

        const sequence = this.seq;

        if (!this.isOpen) {

            this.previousFocus =
                document.activeElement;

            this.dialog.showModal();

            this.options.onOpen?.();
        }

        this.dialog.replaceChildren();

        const header = node(
            'header',
            '',
            'wj-lb-header'
        );

        const brand = node(
            'div',
            '',
            'wj-lb-brand'
        );

        brand.append(
            node('strong', 'WAREHOUSE JOBZ'),
            node('small', 'SIMULATOR')
        );

        const closeButton = this.button(
            '✕',
            () => this.close(),
            'secondary'
        );

        closeButton.setAttribute(
            'aria-label',
            'Close leaderboard'
        );

        header.append(
            brand,
            closeButton
        );

        const hero = node(
            'section',
            '',
            'wj-lb-hero'
        );

        hero.append(
            node('h1', title)
        );

        if (subtitle) {

            hero.append(
                node('p', subtitle)
            );
        }

        const notice = node(
            'div',
            '',
            'wj-lb-notice'
        );

        notice.hidden = true;

        notice.setAttribute(
            'role',
            'status'
        );

        this.dialog.append(
            header,
            hero,
            notice
        );

        this.notice = notice;

        return sequence;
    }

    showNotice(message, error = false) {

        if (!this.notice) return;

        this.notice.hidden = false;

        this.notice.textContent = message;

        this.notice.className =
            error

                ? 'wj-lb-notice error'

                : 'wj-lb-notice success';
    }

    close() {

        this.seq++;

        if (!this.isOpen) return;

        this.dialog.close();

        this.options.onClose?.();

        this.previousFocus?.focus?.();
    }

    dispose() {

        this.close();

        this.dialog.remove();
    }

    metric(label, value) {

        const metric = node(
            'div',
            '',
            'wj-lb-metric'
        );

        metric.append(
            node('small', label),
            node('strong', String(value))
        );

        return metric;
    }

    selectField(
        label,
        options,
        value,
        callback
    ) {

        const wrapper = node(
            'label',
            label,
            'wj-lb-field'
        );

        const select = node('select');

        for (const option of options) {

            const item = node(
                'option',
                option.label
            );

            item.value = option.value;

            select.append(item);
        }

        select.value = value;

        select.addEventListener(
            'change',
            () => callback(select.value)
        );

        wrapper.append(select);

        return wrapper;
    }

    /* =====================================================
       GLOBAL LEADERBOARD
       ===================================================== */

    async open(filter = this.filter) {

        const allowedFilters = [
            'global',
            'usa',
            'ga',
            'jobs'
        ];

        this.filter =
            allowedFilters.includes(filter)

                ? filter

                : 'global';

        const seq = this.show(
            'GLOBAL LEADERBOARD',
            'Play. Train. Rank. Get Discovered.'
        );

        if (!api.supabaseEnabled) {

            this.showNotice(
                'Online rankings are not configured.',
                true
            );

            return;
        }

        const nav = node(
            'div',
            '',
            'wj-lb-nav'
        );

        nav.append(
            this.button(
                'My Profile',
                () => this.openAccount()
            ),

            this.button(
                'Training History',
                () => this.openHistory()
            )
        );

        if (this.options.onDepartments) {

            nav.append(
                this.button(
                    'Departments',
                    () => {

                        this.close();

                        this.options
                            .onDepartments();
                    }
                )
            );
        }

        this.dialog.append(nav);

        const filters = node(
            'div',
            '',
            'wj-lb-filters'
        );

        filters.append(
            this.selectField(
                'Department',

                getDepartments().map(
                    department => ({
                        value: department.id,
                        label: department.name
                    })
                ),

                this.department,

                value => {

                    this.department = value;

                    this.mission = '';

                    this.legacy = false;

                    this.open();
                }
            )
        );

        const missions = getMissions(
            this.department
        ).filter(
            mission =>
                mission.available &&
                mission.ranked
        );

        filters.append(
            this.selectField(
                'Mission',

                [
                    {
                        value: '',
                        label: 'All ranked missions'
                    },

                    ...missions.map(
                        mission => ({
                            value: mission.id,
                            label: mission.name
                        })
                    )
                ],

                this.mission,

                value => {

                    this.mission = value;

                    this.open();
                }
            )
        );

        this.dialog.append(filters);

        const tabs = node(
            'div',
            '',
            'wj-lb-tabs'
        );

        for (
            const [id, label] of [
                ['global', 'Global'],
                ['usa', 'USA'],
                ['ga', 'Georgia'],
                ['jobs', 'Open to work']
            ]
        ) {

            const button = this.button(
                label,

                () => this.open(id),

                this.filter === id
                    ? 'active'
                    : ''
            );

            button.setAttribute(
                'aria-pressed',
                String(this.filter === id)
            );

            tabs.append(button);
        }

        this.dialog.append(tabs);

        if (this.department === 'forklift') {

            const legacyButton = this.button(

                this.legacy

                    ? 'View competitive rankings'

                    : 'View legacy safety rankings',

                () => {

                    this.legacy = !this.legacy;

                    this.open();
                },

                'secondary'
            );

            this.dialog.append(legacyButton);
        }

        const list = node(
            'section',
            'Loading rankings…',
            'wj-lb-list'
        );

        list.setAttribute(
            'aria-live',
            'polite'
        );

        this.dialog.append(list);

        try {

            const filters = {

                country:
                    ['usa', 'ga'].includes(
                        this.filter
                    )
                        ? 'US'
                        : null,

                region:
                    this.filter === 'ga'
                        ? 'GA'
                        : null,

                openToWork:
                    this.filter === 'jobs'
            };

            const rows = this.legacy

                ? await api.getLegacyLeaderboard(
                    filters
                )

                : await api.getLeaderboard({
                    ...filters,

                    department:
                        this.department,

                    mission:
                        this.mission || null
                });

            if (seq !== this.seq) return;

            list.replaceChildren();

            const summary = node(
                'div',
                '',
                'wj-lb-summary'
            );

            summary.append(
                this.metric(
                    'RANKED PLAYERS',
                    number(rows.length)
                ),

                this.metric(
                    'TOP SCORE',

                    rows.length

                        ? number(
                            this.legacy

                                ? rows[0].best_score

                                : rows[0]
                                    .best_competitive_score
                        )

                        : '—'
                ),

                this.metric(
                    'SCORE SCALE',

                    this.legacy

                        ? '100'

                        : '10,000'
                )
            );

            list.append(summary);

            if (!rows.length) {

                const empty = node(
                    'div',
                    '',
                    'wj-lb-empty'
                );

                empty.append(
                    node('h2', 'Be the first to rank'),

                    node(
                        'p',
                        'No verified competitive results match these filters yet.'
                    )
                );

                list.append(empty);

                return;
            }

            for (const player of rows) {

                list.append(
                    this.playerRow(player)
                );
            }

            list.append(
                node(
                    'p',
                    'Rankings include verified results only. Warehouse affiliations are self-reported.',
                    'wj-lb-disclaimer'
                )
            );

        } catch (error) {

            if (seq !== this.seq) return;

            list.textContent =
                errorText(error);

            list.append(
                this.button(
                    'Try again',
                    () => this.open()
                )
            );
        }
    }

playerRow(player) {

    const row = node(
        'article',
        '',
        'wj-lb-ranking-row'
    );

    const rank = node(
        'strong',
        `#${player.rank}`,
        'wj-lb-rank'
    );

    const info = node(
        'div',
        '',
        'wj-lb-player'
    );

    const publicId = player.public_id;

    const name = this.button(
        publicId
            ? `Player ${publicId}`
            : 'Protected Player',

        () => {
            if (!publicId) {
                throw new Error(
                    'Protected player profiles are not configured yet.'
                );
            }

            return this.openPlayer(publicId);
        },

        'name'
    );

    name.disabled = !publicId;

    info.append(
        name,

        node(
            'p',
            [
                player.metro_area,
                player.region,
                player.country
            ].filter(Boolean).join(', ')
        ),

        node(
            'small',
            'Identity protected',
            'wj-lb-protected'
        )
    );

    if (player.open_to_work) {

        info.append(
            this.recruitmentButton(player)
        );
    }

    const score = node(
        'div',
        '',
        'wj-lb-score'
    );

    score.append(
        node(
            'strong',

            number(
                this.legacy
                    ? player.best_score
                    : player.best_competitive_score
            )
        ),

        node(
            'small',

            this.legacy
                ? '/ 100'
                : '/ 10,000'
        )
    );

    row.append(
        rank,
        info,
        score
    );

    return row;
}
/* =====================================================
   RECRUITER ACCESS & CANDIDATE INTRODUCTIONS
   ===================================================== */

recruitmentButton(player) {

    const button = this.button(
        '● OPEN TO WORK · CONNECT',

        () => this.openRecruitment(
            player.public_id
        ),

        'recruitment'
    );

    button.setAttribute(
        'aria-label',
        'Connect with available warehouse candidate'
    );

    button.title =
        'View candidate skills and request an introduction';

    button.disabled =
        !player.public_id;

    return button;
}


async openRecruitment(publicId) {

    if (!publicId) {

        throw new Error(
            'Candidate recruitment is not available yet.'
        );
    }

    const seq = this.show(
        'CONNECT WITH TALENT',
        'Discover warehouse talent through demonstrated skills.'
    );

    const status = node(
        'p',
        'Loading candidate…'
    );

    this.dialog.append(status);

    try {

        const candidate =
            await api.getPublicProfile(publicId);

        if (seq !== this.seq) return;

        status.remove();

        if (
            !candidate ||
            !candidate.open_to_work ||
            candidate.public_id !== publicId
        ) {

            this.showNotice(
                'This candidate is no longer available.',
                true
            );

            return;
        }

        const hero = node(
            'section',
            '',
            'wj-lb-profile'
        );

        const avatar = node(
            'div',
            'WJ',
            'wj-lb-avatar'
        );

        const details = node('div');

        details.append(

            node(
                'h2',
                `Player ${candidate.public_id}`
            ),

            node(
                'p',
                [
                    candidate.metro_area,
                    candidate.region,
                    candidate.country
                ].filter(Boolean).join(', ')
            ),

            node(
                'strong',
                '● AVAILABLE FOR WORK',
                'wj-lb-available'
            )
        );

        hero.append(
            avatar,
            details
        );

        this.dialog.append(hero);

        const skills =
            await api.getSkillsPassport(publicId);

        if (seq !== this.seq) return;

        const metrics = node(
            'div',
            '',
            'wj-lb-summary'
        );

        const totalMissions = skills.reduce(
            (total, skill) =>
                total +
                Number(skill.completed_missions || 0),
            0
        );

        const bestScore = Math.max(
            0,
            ...skills.map(
                skill =>
                    Number(
                        skill.best_competitive_score || 0
                    )
            )
        );

        metrics.append(

            this.metric(
                'DEPARTMENTS',
                skills.length
            ),

            this.metric(
                'TOP SCORE',
                number(bestScore)
            ),

            this.metric(
                'VERIFIED MISSIONS',
                number(totalMissions)
            )
        );

        this.dialog.append(metrics);

        const performance = node(
            'section',
            '',
            'wj-lb-panel'
        );

        performance.append(
            node(
                'h2',
                'Warehouse Skills'
            )
        );

        for (const skill of skills) {

            const department = getDepartment(
                skill.department
            );

            const item = node(
                'div',
                '',
                'wj-lb-skill'
            );

            const heading = node(
                'div',
                '',
                'wj-lb-skill-header'
            );

            heading.append(

                node(
                    'strong',
                    department?.name ||
                    skill.department
                ),

                node(
                    'strong',
                    `${number(
                        skill.best_competitive_score
                    )}/10,000`
                )
            );

            const progress = node('progress');

            progress.max = 10000;

            progress.value = Math.min(
                10000,
                Math.max(
                    0,
                    Number(
                        skill.best_competitive_score || 0
                    )
                )
            );

            item.append(
                heading,
                progress
            );

            performance.append(item);
        }

        if (!skills.length) {

            performance.append(
                node(
                    'p',
                    'No verified department results yet.'
                )
            );
        }

        this.dialog.append(performance);

        const locked = node(
            'section',
            '',
            'wj-lb-panel wj-lb-locked'
        );

        locked.append(
            node(
                'h2',
                'Protected Candidate Information'
            ),

            node(
                'p',
                'Contact information is released only after payment and candidate approval.'
            )
        );

        for (const label of [

            'Full name',
            'Email address',
            'Mobile number',
            'Warehouse employer'

        ]) {

            const item = node(
                'div',
                '',
                'wj-lb-locked-field'
            );

            item.append(

                node(
                    'span',
                    `🔒 ${label}`
                ),

                node(
                    'strong',
                    'PROTECTED'
                )
            );

            locked.append(item);
        }

        this.dialog.append(locked);

        const pricing = node(
            'section',
            '',
            'wj-lb-recruitment-price'
        );

        pricing.append(

            node(
                'small',
                'ONE-TIME INTRODUCTION FEE'
            ),

            node(
                'h2',
                '$19.99'
            ),

            node(
                'p',
                'No subscription required.'
            )
        );

        const checkout = this.button(

            'CONNECT WITH CANDIDATE — $19.99',

            () => this.openRecruiterCheckout(
                publicId
            ),

            'primary checkout'
        );

        pricing.append(

            checkout,

            node(
                'small',
                'Secure Stripe checkout · Candidate approval required'
            )
        );

        this.dialog.append(

            pricing,

            this.button(
                'Back to Leaderboard',
                () => this.open(),
                'secondary'
            ),

            node(
                'p',
                'Simulation results are supplementary training information, not professional certification.',
                'wj-lb-disclaimer'
            )
        );

    } catch (error) {

        if (seq !== this.seq) return;

        status.remove();

        this.showNotice(
            errorText(error),
            true
        );
    }
}


async openRecruiterCheckout(publicId) {

    const seq = this.show(
        'RECRUITER CHECKOUT',
        'Request a qualified candidate introduction.'
    );

    try {

        const user = await api.getUser();

        if (seq !== this.seq) return;

        if (!user) {

            this.renderRecruiterLogin(publicId);

            return;
        }

        const form = node(
            'form',
            '',
            'wj-lb-form'
        );

        const fields = [

            {
                name: 'company',
                label: 'Company name',
                maxLength: 120
            },

            {
                name: 'job_title',
                label: 'Job title',
                maxLength: 120
            },

            {
                name: 'job_location',
                label: 'Job location',
                maxLength: 120
            },

            {
                name: 'pay_range',
                label: 'Hourly pay / salary range',
                maxLength: 80
            },

            {
                name: 'shift',
                label: 'Shift / schedule',
                maxLength: 120
            }

        ];

        for (const field of fields) {

            const label = node(
                'label',
                field.label
            );

            const input = node('input');

            input.name = field.name;

            input.required = true;

            input.maxLength =
                field.maxLength;

            label.append(input);

            form.append(label);
        }

        const messageLabel = node(
            'label',
            'Job opportunity details'
        );

        const message = node('textarea');

        message.name = 'message';

        message.required = true;

        message.maxLength = 2000;

        message.rows = 5;

        message.placeholder =
            'Describe the job opportunity and requirements.';

        messageLabel.append(message);

        form.append(messageLabel);

        const terms = node(
            'label',
            '',
            'wj-lb-checkbox'
        );

        const checkbox = node('input');

        checkbox.type = 'checkbox';

        checkbox.required = true;

        checkbox.name = 'accepted_terms';

        terms.append(

            checkbox,

            node(
                'span',
                'I agree to use candidate information only for legitimate recruitment and understand that the candidate must approve the introduction.'
            )
        );

        form.append(terms);

        const submit = node(
            'button',
            'CONTINUE TO STRIPE — $19.99',
            'wj-lb-button primary checkout'
        );

        submit.type = 'submit';

        form.append(submit);

        form.addEventListener(

            'submit',

            async event => {

                event.preventDefault();

                submit.disabled = true;

                submit.textContent =
                    'CREATING SECURE CHECKOUT…';

                try {

                    const data =
                        new FormData(form);

                    const result =
                        await api.createRecruiterCheckout({

                            candidate_public_id:
                                publicId,

                            company:
                                String(
                                    data.get('company')
                                ).trim(),

                            job_title:
                                String(
                                    data.get('job_title')
                                ).trim(),

                            job_location:
                                String(
                                    data.get('job_location')
                                ).trim(),

                            pay_range:
                                String(
                                    data.get('pay_range')
                                ).trim(),

                            shift:
                                String(
                                    data.get('shift')
                                ).trim(),

                            message:
                                String(
                                    data.get('message')
                                ).trim(),

                            accepted_terms:
                                data.has('accepted_terms')
                        });

                    if (seq !== this.seq) return;

                    if (
                        result.status === 'accepted' ||
                        result.status === 'paid' ||
                        result.status === 'pending'
                    ) {

                        this.showNotice(
                            'An introduction request already exists. Check your recruiter dashboard for its status.'
                        );

                        submit.textContent =
                            'INTRODUCTION REQUEST EXISTS';

                        return;
                    }

                    if (!result.url) {

                        throw new Error(
                            'Checkout could not be created.'
                        );
                    }

                    const url = new URL(
                        result.url
                    );

                    if (
                        url.protocol !== 'https:' ||
                        url.hostname !==
                            'checkout.stripe.com'
                    ) {

                        throw new Error(
                            'Invalid checkout destination.'
                        );
                    }

                    window.location.assign(
                        url.href
                    );

                } catch (error) {

                    if (seq !== this.seq) return;

                    this.showNotice(
                        errorText(error),
                        true
                    );

                    submit.disabled = false;

                    submit.textContent =
                        'CONTINUE TO STRIPE — $19.99';
                }
            }
        );

        this.dialog.append(

            form,

            this.button(
                'Back to Candidate',
                () => this.openRecruitment(publicId),
                'secondary'
            )
        );

    } catch (error) {

        if (seq !== this.seq) return;

        this.showNotice(
            errorText(error),
            true
        );
    }
}


renderRecruiterLogin(publicId) {

    const seq = this.seq;

    const panel = node(
        'section',
        '',
        'wj-lb-panel'
    );

    panel.append(

        node(
            'h2',
            'Recruiter Sign In'
        ),

        node(
            'p',
            'Sign in to purchase a candidate introduction.'
        )
    );

    const form = node(
        'form',
        '',
        'wj-lb-form'
    );

    const label = node(
        'label',
        'Business email address'
    );

    const email = node('input');

    email.type = 'email';

    email.required = true;

    email.autocomplete = 'email';

    email.placeholder =
        'recruiter@company.com';

    label.append(email);

    const submit = node(
        'button',
        'EMAIL SECURE SIGN-IN LINK',
        'wj-lb-button primary'
    );

    submit.type = 'submit';

    form.append(
        label,
        submit
    );

    form.addEventListener(

        'submit',

        async event => {

            event.preventDefault();

            submit.disabled = true;

            try {

                await api.signInRecruiter(
                    email.value,
                    publicId
                );

                if (seq !== this.seq) return;

                this.showNotice(
                    'Check your email for your secure recruiter sign-in link.'
                );

            } catch (error) {

                if (seq !== this.seq) return;

                this.showNotice(
                    errorText(error),
                    true
                );

            } finally {

                submit.disabled = false;
            }
        }
    );

    panel.append(form);

    this.dialog.append(panel);
}
    /* =====================================================
       AUTHENTICATION & PLAYER ACCOUNT
       ===================================================== */

    async openAccount(run = null) {

        const seq = this.show(
            'MY PLAYER PROFILE',
            'Build your warehouse skills passport.'
        );

        const status = node(
            'p',
            'Loading account…'
        );

        this.dialog.append(status);

        try {

            const user =
                await api.getUser();

            if (seq !== this.seq) return;

            status.remove();

            if (!user) {

                this.renderLogin(run);

                return;
            }

            const profile =
                await api.getMyProfile() || {};

            if (seq !== this.seq) return;

            this.renderProfileForm(
                profile,
                run
            );

        } catch (error) {

            if (seq !== this.seq) return;

            status.textContent =
                errorText(error);

            this.showNotice(
                errorText(error),
                true
            );
        }
    }

    renderLogin(run) {

        const panel = node(
            'section',
            '',
            'wj-lb-panel'
        );

        panel.append(
            node(
                'h2',
                'Create your player account'
            ),

            node(
                'p',
                'Save training results, build your profile and compete in warehouse rankings.'
            )
        );

        const form = node(
            'form',
            '',
            'wj-lb-form'
        );

        const label = node(
            'label',
            'Email address'
        );

        const email = node('input');

        email.type = 'email';

        email.required = true;

        email.autocomplete = 'email';

        email.placeholder =
            'you@example.com';

        label.append(email);

        const submit = node(
            'button',
            'EMAIL SIGN-IN LINK',
            'wj-lb-button primary'
        );

        submit.type = 'submit';

        form.append(label, submit);

        form.addEventListener(
            'submit',
            async event => {

                event.preventDefault();

                submit.disabled = true;

                try {

                    await api.signIn(email.value);

                    this.showNotice(
                        'Check your email for a secure sign-in link.'
                    );

                } catch (error) {

                    this.showNotice(
                        errorText(error),
                        true
                    );

                } finally {

                    submit.disabled = false;
                }
            }
        );

        panel.append(form);

        if (run) {

            panel.append(
                node(
                    'p',
                    'Signing in may reload the game. Complete a new mission after signing in if this result is lost.',
                    'wj-lb-disclaimer'
                )
            );
        }

        this.dialog.append(panel);
    }

    renderProfileForm(profile, run) {

        const seq = this.seq;

        const form = node(
            'form',
            '',
            'wj-lb-form'
        );

        const fields = [

            [
                'display_name',
                'Full player name',
                true,
                80
            ],

            [
                'username',
                'Public username',
                true,
                40
            ],

            [
                'city',
                'City',
                true,
                80
            ],

            [
                'region',
                'State / region code',
                true,
                80
            ],

            [
                'country',
                'Country code',
                true,
                2
            ],

            [
                'warehouse',
                'Warehouse / employer (optional)',
                false,
                120
            ]
        ];

        for (
            const [
                key,
                label,
                required,
                maxLength
            ] of fields
        ) {

            const wrapper = node(
                'label',
                label
            );

            const input = node('input');

            input.name = key;

            input.required = required;

            input.maxLength = maxLength;

            input.value =
                profile[key] ||

                (
                    key === 'country'
                        ? 'US'
                        : ''
                );

            if (key === 'region') {

                input.placeholder =
                    'Example: GA';
            }

            if (key === 'warehouse') {

                input.placeholder =
                    'Example: UPS, Amazon, DP World';
            }

            wrapper.append(input);

            form.append(wrapper);
        }

        const privacy = node(
            'section',
            '',
            'wj-lb-panel'
        );

        privacy.append(
            node('h3', 'Profile visibility')
        );

        for (
            const [key, label] of [

                [
                    'public_profile',
                    'Publish my name, location, warehouse and verified game results.'
                ],

                [
                    'open_to_work',
                    'Show recruiters that I am open to warehouse jobs.'
                ]
            ]
        ) {

            const wrapper = node(
                'label',
                '',
                'wj-lb-checkbox'
            );

            const checkbox = node('input');

            checkbox.type = 'checkbox';

            checkbox.name = key;

            checkbox.checked =
                Boolean(profile[key]);

            wrapper.append(
                checkbox,
                node('span', label)
            );

            privacy.append(wrapper);
        }

        privacy.append(
            node(
                'small',
                'Your email address is not displayed on your public profile. Warehouse affiliation is self-reported.'
            )
        );

        form.append(privacy);

        const save = node(
            'button',
            'SAVE PLAYER PROFILE',
            'wj-lb-button primary'
        );

        save.type = 'submit';

        form.append(save);

        form.addEventListener(
            'submit',
            async event => {

                event.preventDefault();

                save.disabled = true;

                try {

                    const data =
                        new FormData(form);

                    const saved =
                        await api.saveProfile({

                            ...Object.fromEntries(data),

                            public_profile:
                                data.has('public_profile'),

                            open_to_work:
                                data.has('open_to_work')
                        });

                    if (seq !== this.seq) return;

                    this.options
                        .onProfileSaved?.(saved);

                    if (run) {

                        await this.openSubmission(
                            run
                        );

                    } else {

                        await this.openAccount();

                        this.showNotice(
                            'Your player profile has been saved.'
                        );
                    }

                } catch (error) {

                    if (seq === this.seq) {

                        this.showNotice(
                            errorText(error),
                            true
                        );
                    }

                } finally {

                    save.disabled = false;
                }
            }
        );

        this.dialog.append(form);

        const actions = node(
            'div',
            '',
            'wj-lb-nav'
        );

        if (profile.public_profile) {

            actions.append(
                this.button(
                    'View Public Profile',

                    () => this.openPlayer(
                        profile.username
                    )
                ),

                this.button(
                    'Share Skills Passport',

                    async () => {

                        const result =
                            await api.sharePlayerProfile();

                        this.showNotice(
                            result.copied

                                ? 'Profile link copied.'

                                : result.url
                        );
                    }
                )
            );
        }

        actions.append(
            this.button(
                'Training History',
                () => this.openHistory()
            ),

            this.button(
                'Leaderboard',
                () => this.open()
            ),

            this.button(
                'Sign Out',

                async () => {

                    await api.signOut();

                    await this.openAccount();
                },

                'secondary'
            )
        );

        this.dialog.append(actions);
    }

    /* =====================================================
       COMPETITIVE SCORE SUBMISSION
       ===================================================== */

    async openSubmission(run) {

        const department =
            run?.department || 'forklift';

        const departmentName =
            api.DEPARTMENT_NAMES[department] ||
            department;

        const seq = this.show(
            'SAVE YOUR RESULTS',
            departmentName
        );

        const status = node(
            'p',
            'Checking player profile…'
        );

        this.dialog.append(status);

        try {

            const profile =
                await api.getMyProfile();

            if (seq !== this.seq) return;

            if (!profile) {

                await this.openAccount(run);

                return;
            }

            status.remove();

            const score =
                run.competitiveScore ??
                run.score ??
                0;

            const panel = node(
                'section',
                '',
                'wj-lb-score-hero'
            );

            panel.append(
                node(
                    'small',
                    'MISSION RESULT'
                ),

                node(
                    'h2',
                    number(score)
                ),

                node(
                    'p',

                    run.competitiveScore != null

                        ? 'OUT OF 10,000'

                        : 'OUT OF 100'
                ),

                node(
                    'strong',
                    run.rank || departmentName
                )
            );

            this.dialog.append(panel);

            this.dialog.append(
                node(
                    'p',
                    `Player: ${profile.display_name}`
                ),

                node(
                    'p',
                    locationText(profile)
                ),

                node(
                    'p',

                    profile.warehouse ||
                    'Independent / not disclosed'
                )
            );

            if (!profile.public_profile) {

                this.dialog.append(
                    node(
                        'p',
                        'Your result will remain private unless you publish your player profile.',
                        'wj-lb-disclaimer'
                    )
                );
            }

            const submit = this.button(
                'SAVE TRAINING RESULT',

                async () => {

                    submit.disabled = true;

                    try {

                        const result =
                            department === 'forklift'

                                ? await api.submitScore(run)

                                : await api.submitDepartmentScore(run);

                        if (seq !== this.seq) return;

                        const state =
                            result.verification_status ||
                            'pending';

                        this.showNotice(
                            state === 'verified'

                                ? 'Result verified.'

                                : state === 'rejected'

                                    ? 'This result did not pass verification.'

                                    : 'Result saved. Pending independent verification.'
                        );

                        submit.textContent =
                            'RESULT SAVED';

                        if (profile.public_profile) {

                            this.dialog.append(
                                this.button(
                                    'Share Player Profile',

                                    async () => {

                                        const shared =
                                            await api.shareMyScore(
                                                run
                                            );

                                        this.showNotice(
                                            shared.copied

                                                ? 'Profile link copied.'

                                                : shared.url
                                        );
                                    }
                                )
                            );
                        }

                    } catch (error) {

                        if (seq === this.seq) {

                            this.showNotice(
                                errorText(error),
                                true
                            );
                        }

                        submit.disabled = false;
                    }
                },

                'primary'
            );

            this.dialog.append(
                submit,

                this.button(
                    'Back to Leaderboard',
                    () => this.open()
                )
            );

        } catch (error) {

            if (seq !== this.seq) return;

            this.showNotice(
                errorText(error),
                true
            );
        }
    }

    /* =====================================================
       PUBLIC SKILLS PASSPORT
       ===================================================== */

    async openPlayer(username) {

        const seq = this.show(
            'WAREHOUSE SKILLS PASSPORT',
            'Simulation-based training achievements'
        );

        const status = node(
            'p',
            'Loading player…'
        );

        this.dialog.append(status);

        try {

            const [profile, skills] =
                await Promise.all([

                    api.getPublicProfile(username),

                    api.getSkillsPassport(username)
                ]);

            if (seq !== this.seq) return;

            status.remove();

            if (!profile) {

                this.showNotice(
                    'This player profile is private or unavailable.',
                    true
                );

                return;
            }

            const hero = node(
                'section',
                '',
                'wj-lb-profile'
            );

            const initials = 'WJ';

            const avatar = node(
                 'div',
                 initials,
                 'wj-lb-avatar'
            );

            const details = node('div');

            details.append(

            node(
               'h2',

             profile.public_id
            ? `Player ${profile.public_id}`
            : 'Protected Player'
    ),

            node(
                'p',

            [
            profile.metro_area,
            profile.region,
            profile.country
            ].filter(Boolean).join(', ')
            || 'Location not disclosed'
    ),

            node(
            'small',
            'Candidate identity protected',
            'wj-lb-protected'
    )
);

if (profile.open_to_work) {

             details.append(
             this.recruitmentButton(profile)
    );
}

             hero.append(
    avatar,
    details
);

            this.dialog.append(hero);

            const totalXP = skills.reduce(
                (total, skill) =>
                    total +
                    Number(skill.total_xp || 0),
                0
            );

            const completed = skills.reduce(
                (total, skill) =>
                    total +
                    Number(
                        skill.completed_missions || 0
                    ),
                0
            );

            const metrics = node(
                'div',
                '',
                'wj-lb-summary'
            );

            metrics.append(
                this.metric(
                    'DEPARTMENTS',
                    `${skills.length}/9`
                ),

                this.metric(
                    'VERIFIED XP',
                    number(totalXP)
                ),

                this.metric(
                    'MISSIONS',
                    number(completed)
                )
            );

            this.dialog.append(metrics);

            this.dialog.append(
                node(
                    'h2',
                    'Department Performance'
                )
            );

            for (const department of
                getDepartments()
            ) {

                const skill = skills.find(
                    item =>
                        item.department ===
                        department.id
                );

                const panel = node(
                    'article',
                    '',
                    'wj-lb-skill'
                );

                const header = node(
                    'div',
                    '',
                    'wj-lb-skill-header'
                );

                header.append(
                    node(
                        'strong',
                        `${department.icon} ${department.name}`
                    ),

                    node(
                        'strong',

                        skill

                            ? `${number(
                                skill.best_competitive_score
                            )}/10,000`

                            : 'Not ranked'
                    )
                );

                panel.append(header);

                if (skill) {

                    const progress =
                        node('progress');

                    progress.max = 10000;

                    progress.value =
                        Number(
                            skill.best_competitive_score
                        );

                    progress.setAttribute(
                        'aria-label',
                        department.name + ' best score'
                    );

                    panel.append(
                        progress,

                        node(
                            'small',

                            `${number(
                                skill.completed_missions
                            )} verified missions · ` +

                            `${number(
                                skill.total_xp
                            )} XP`
                        )
                    );
                }

                this.dialog.append(panel);
            }

            const actions = node(
                'div',
                '',
                'wj-lb-nav'
            );

            actions.append(
                this.button(
                    'Share Profile',

                    async () => {

                        const result =
                            await api.sharePlayerProfile(
                                username
                            );

                        this.showNotice(
                            result.copied

                                ? 'Profile link copied.'

                                : result.url
                        );
                    },

                    'primary'
                ),

                this.button(
                    'Back to Leaderboard',
                    () => this.open()
                )
            );

            this.dialog.append(
                actions,

                node(
                    'p',
                    'Game results are supplementary training information, not professional certification. Warehouse affiliation is self-reported.',
                    'wj-lb-disclaimer'
                )
            );

        } catch (error) {

            if (seq !== this.seq) return;

            this.showNotice(
                errorText(error),
                true
            );
        }
    }

    /* =====================================================
       PRIVATE TRAINING HISTORY
       ===================================================== */

    async openHistory() {

        const seq = this.show(
            'MY TRAINING HISTORY',
            'Track your improvement across departments.'
        );

        try {

            const user =
                await api.getUser();

            if (seq !== this.seq) return;

            if (!user) {

                await this.openAccount();

                return;
            }

            const [results, forklift] =
                await Promise.all([

                    api.getMyTrainingHistory(),

                    api.getMyScores()
                ]);

            if (seq !== this.seq) return;

            const history = [

                ...results,

                ...forklift.map(item => ({
                    ...item,
                    department: 'forklift',
                    mission_id: 'full-shift',
                    legacy_score: item.score
                }))

            ].sort(
                (a, b) =>
                    new Date(b.created_at) -
                    new Date(a.created_at)
            );

            if (!history.length) {

                this.dialog.append(
                    node(
                        'p',
                        'Complete and save a mission to start your training history.'
                    )
                );
            }

            for (const item of history) {

                const card = node(
                    'article',
                    '',
                    'wj-lb-panel'
                );

                card.append(
                    node(
                        'h3',

                        api.DEPARTMENT_NAMES[
                            item.department
                        ] || item.department
                    ),

                    node(
                        'p',

                        `Score: ${number(
                            item.competitive_score ??
                            item.legacy_score
                        )}` +

                        (
                            item.competitive_score != null

                                ? '/10,000'

                                : '/100'
                        )
                    ),

                    node(
                        'p',
                        `XP: ${number(item.xp)}`
                    ),

                    node(
                        'p',

                        `Status: ${
                            item.verification_status
                        }`
                    ),

                    node(
                        'small',

                        new Date(
                            item.created_at
                        ).toLocaleString()
                    )
                );

                this.dialog.append(card);
            }

            this.dialog.append(
                this.button(
                    'Back to Profile',
                    () => this.openAccount()
                )
            );

        } catch (error) {

            if (seq !== this.seq) return;

            this.showNotice(
                errorText(error),
                true
            );
        }
    }

    /* =====================================================
       MOBILE-FIRST LEADERBOARD STYLES
       ===================================================== */

    injectStyles() {

        if (
            document.getElementById(
                'wj-leaderboard-v2-styles'
            )
        ) return;

        const style = node('style');

        style.id =
            'wj-leaderboard-v2-styles';

        style.textContent = `
            .wj-leaderboard-v2 {
                position: fixed;
                inset: 0;
                margin: auto;
                width: min(920px, 96vw);
                max-width: 96vw;
                max-height: 92dvh;
                padding: 24px;
                overflow-y: auto;
                overscroll-behavior: contain;
                background: #10151c;
                color: #f8fafc;
                border: 1px solid #374151;
                border-radius: 20px;
                font-family: system-ui, sans-serif;
                box-sizing: border-box;
                touch-action: pan-y;
            }

            .wj-leaderboard-v2::backdrop {
                background: rgba(0,0,0,.85);
            }

            .wj-leaderboard-v2 * {
                box-sizing: border-box;
            }

            .wj-leaderboard-v2 h1,
            .wj-leaderboard-v2 h2,
            .wj-leaderboard-v2 h3 {
                margin: 10px 0;
                line-height: 1.2;
            }

            .wj-leaderboard-v2 p {
                margin: 8px 0;
                line-height: 1.5;
            }

            .wj-lb-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 16px;
                border-bottom: 1px solid #344052;
                padding-bottom: 16px;
            }

            .wj-lb-brand strong {
                display: block;
                font-size: 22px;
                font-weight: 900;
                color: #facc15;
            }

            .wj-lb-brand small {
                font-size: 10px;
                letter-spacing: 5px;
                color: #aab4c4;
            }

            .wj-lb-hero {
                padding: 20px 0;
            }

            .wj-lb-hero h1 {
                font-size: clamp(26px,5vw,42px);
                font-weight: 900;
                color: #facc15;
            }

            .wj-lb-hero p {
                color: #aab4c4;
            }

            .wj-lb-button {
                min-height: 46px;
                padding: 12px 16px;
                border: 1px solid #405069;
                border-radius: 10px;
                background: #263141;
                color: #fff;
                font-size: 14px;
                font-weight: 700;
                cursor: pointer;
                touch-action: manipulation;
            }

            .wj-lb-button.primary,
            .wj-lb-button.active {
                background: #facc15;
                color: #111827;
                border-color: #facc15;
            }

            .wj-lb-button.secondary {
                background: transparent;
            }

            .wj-lb-button:disabled {
                opacity: .55;
                cursor: default;
            }

            .wj-lb-button:focus-visible,
            .wj-leaderboard-v2 input:focus-visible,
            .wj-leaderboard-v2 select:focus-visible {
                outline: 3px solid #facc15;
                outline-offset: 2px;
            }

            .wj-lb-button.name {
                background: transparent;
                border: 0;
                color: #f8fafc;
                text-align: left;
                padding: 4px 0;
                min-height: 44px;
                font-size: 17px;
                overflow-wrap: anywhere;
            }

            .wj-lb-nav,
            .wj-lb-tabs {
                display: flex;
                flex-wrap: wrap;
                gap: 8px;
                margin: 14px 0;
            }

            .wj-lb-filters {
                display: grid;
                grid-template-columns:
                    repeat(2,minmax(0,1fr));
                gap: 12px;
            }

            .wj-lb-field,
            .wj-lb-form label {
                display: flex;
                flex-direction: column;
                gap: 8px;
                font-size: 13px;
                font-weight: 600;
                color: #cbd5e1;
            }

            .wj-leaderboard-v2 input:not(
                [type="checkbox"]
            ),
            .wj-leaderboard-v2 select {
                width: 100%;
                min-height: 48px;
                padding: 12px;
                background: #0b1018;
                color: #f8fafc;
                border: 1px solid #405069;
                border-radius: 10px;
                font-size: 16px;
            }

            .wj-lb-form {
                display: grid;
                gap: 16px;
                margin: 16px 0;
            }

            .wj-lb-form .wj-lb-checkbox {
                display: flex;
                flex-direction: row;
                align-items: flex-start;
                gap: 12px;
                margin: 12px 0;
                line-height: 1.5;
            }

            .wj-lb-checkbox input {
                width: 20px;
                height: 20px;
                flex-shrink: 0;
                accent-color: #facc15;
            }

            .wj-lb-summary {
                display: grid;
                grid-template-columns:
                    repeat(3,minmax(0,1fr));
                gap: 10px;
                margin: 18px 0;
            }

            .wj-lb-metric {
                padding: 14px 8px;
                border-radius: 12px;
                background: #202936;
                text-align: center;
            }

            .wj-lb-metric small {
                display: block;
                color: #aab4c4;
                font-size: 10px;
                margin-bottom: 8px;
            }

            .wj-lb-metric strong {
                color: #facc15;
                font-size: clamp(18px,4vw,26px);
            }

            .wj-lb-ranking-row {
                display: grid;
                grid-template-columns:
                    42px minmax(0,1fr) auto;
                align-items: center;
                gap: 12px;
                padding: 16px;
                margin: 8px 0;
                border-radius: 14px;
                background: #202936;
            }

            .wj-lb-rank {
                color: #facc15;
                font-size: 20px;
            }

            .wj-lb-player p {
                color: #aab4c4;
                font-size: 13px;
                margin: 4px 0;
                overflow-wrap: anywhere;
            }

            .wj-lb-score {
                text-align: right;
            }

            .wj-lb-score strong {
                display: block;
                font-size: clamp(19px,4vw,27px);
                color: #facc15;
            }

            .wj-lb-score small {
                color: #aab4c4;
                font-size: 11px;
            }

            .wj-lb-available {
                display: inline-block;
                color: #86efac;
                font-size: 10px;
                font-weight: 800;
                margin-top: 8px;
            }

            .wj-lb-panel,
            .wj-lb-skill,
            .wj-lb-empty {
                padding: 18px;
                background: #202936;
                border: 1px solid #344052;
                border-radius: 14px;
                margin: 12px 0;
            }

            .wj-lb-empty {
                text-align: center;
                padding: 36px 18px;
            }

            .wj-lb-profile {
                display: flex;
                align-items: center;
                gap: 18px;
                padding: 20px;
                border-radius: 16px;
                background: #202936;
            }

            .wj-lb-avatar {
                display: grid;
                place-items: center;
                width: 70px;
                height: 70px;
                flex-shrink: 0;
                border-radius: 50%;
                background: #facc15;
                color: #111827;
                font-size: 24px;
                font-weight: 900;
            }

            .wj-lb-skill-header {
                display: flex;
                justify-content: space-between;
                gap: 12px;
                font-size: 14px;
            }

            .wj-lb-skill-header strong:last-child {
                color: #facc15;
                text-align: right;
            }

            .wj-lb-skill progress {
                display: block;
                width: 100%;
                height: 10px;
                accent-color: #facc15;
                margin: 14px 0;
            }

            .wj-lb-skill small {
                color: #aab4c4;
            }

            .wj-lb-score-hero {
                padding: 30px;
                text-align: center;
                background: #202936;
                border-radius: 18px;
                margin: 14px 0;
            }

            .wj-lb-score-hero h2 {
                font-size: clamp(48px,12vw,80px);
                color: #facc15;
            }

            .wj-lb-notice {
                padding: 14px;
                border-radius: 10px;
                margin: 10px 0;
                overflow-wrap: anywhere;
            }

            .wj-lb-notice.success {
                background: #14532d;
                color: #dcfce7;
            }

            .wj-lb-notice.error {
                background: #7f1d1d;
                color: #fee2e2;
            }

            .wj-lb-disclaimer {
                color: #aab4c4;
                font-size: 12px;
                line-height: 1.6;
                margin: 18px 0;
            }

            @media (max-width: 600px) {

                .wj-leaderboard-v2 {
                    width: 100vw;
                    max-width: 100vw;
                    height: 100dvh;
                    max-height: 100dvh;
                    border-radius: 0;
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

                .wj-lb-filters {
                    grid-template-columns: 1fr;
                }

                .wj-lb-ranking-row {
                    grid-template-columns:
                        30px minmax(0,1fr) auto;
                    padding: 12px;
                    gap: 8px;
                }

                .wj-lb-rank {
                    font-size: 16px;
                }

                .wj-lb-tabs {
                    display: grid;
                    grid-template-columns:
                        repeat(2,minmax(0,1fr));
                }

                .wj-lb-profile {
                    padding: 14px;
                }

                .wj-lb-avatar {
                    width: 54px;
                    height: 54px;
                    font-size: 20px;
                }
            }
        `;

        document.head.append(style);
    }
}

export default Leaderboard;
