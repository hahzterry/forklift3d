
import {
    supabaseEnabled,
    getLeaderboard,
    getMyProfile,
    getPublicProfile,
    getProfileUrl,
    getUser,
    saveProfile,
    signIn,
    signOut,
    sendRecruiterInquiry,
    getMyInquiries,
} from '../services/supabase.js';

const el = (tag, className, text) => {

    const node = document.createElement(tag);

    if (className) {
        node.className = className;
    }

    if (text !== undefined) {
        node.textContent = text;
    }

    return node;
};

function button(text, action, primary = false) {

    const node = el(
        'button',
        `fs-btn${primary ? ' fs-primary' : ''}`,
        text
    );

    node.type = 'button';
    node.onclick = action;

    return node;
}

function field(label, name, value = '', type = 'text') {

    const wrap = el('div', 'wj-field');

    const input = el('input', 'wj-input');

    input.name = name;
    input.type = type;
    input.value = value;
    input.id = `wj-${name}`;

    const title = el('label', '', label);

    title.htmlFor = input.id;

    wrap.append(title, input);

    return wrap;
}

function checkbox(label, name, checked = false) {

    const wrap = el('label', 'wj-checkbox');

    const input = el('input');

    input.type = 'checkbox';
    input.name = name;
    input.checked = checked;

    wrap.append(input, el('span', '', label));

    return wrap;
}

function stat(value, label) {

    const node = el('div', 'wj-stat');

    node.append(
        el('strong', '', value),
        el('small', '', label)
    );

    return node;
}

export class Leaderboard {

    constructor(root, options = {}) {

        this.root = root;

        this.options = {
            region: 'GA',
            country: 'US',
            ...options,
        };

        this.filter = 'global';
        this.requestId = 0;

        this.overlay = el(
            'div',
            'wj-overlay fs-hidden'
        );

        this.overlay.setAttribute(
            'role',
            'dialog'
        );

        this.overlay.setAttribute(
            'aria-modal',
            'true'
        );

        this.overlay.setAttribute(
            'aria-label',
            'Warehouse Jobz online services'
        );

        root.appendChild(this.overlay);

        this._keyHandler = event => {

            if (
                event.key === 'Escape' &&
                this.isOpen
            ) {
                event.stopImmediatePropagation();
                this.close();
            }
        };

        this.overlay.addEventListener(
            'keydown',
            this._keyHandler
        );
    }

    get isOpen() {

        return !this.overlay.classList.contains(
            'fs-hidden'
        );
    }

    _show(title, subtitle = '') {

        if (!this.isOpen) {
            this.previousFocus =
                document.activeElement;

            this.options.onOpen?.();
        }

        this.requestId++;

        this.overlay.replaceChildren();

        this.overlay.classList.remove(
            'fs-hidden'
        );

        this.card = el(
            'div',
            'fs-card wj-leaderboard'
        );

        const close = button(
            '✕',
            () => this.close()
        );

        close.classList.add('fs-close');

        close.setAttribute(
            'aria-label',
            'Close'
        );

        this.card.append(
            close,
            el(
                'div',
                'wj-eyebrow',
                'WAREHOUSE JOBZ FORKLIFT'
            ),
            el('h1', '', title),
            el('p', 'fs-sub', subtitle)
        );

        this.overlay.appendChild(this.card);

        close.focus();

        return this.card;
    }

    close() {

        this.requestId++;

        this.overlay.classList.add(
            'fs-hidden'
        );

        this.previousFocus?.focus?.();

        this.options.onClose?.();
    }

    async open(filter = this.filter) {

        this.filter = filter;

        const card = this._show(
            'HALL OF FAME',
            'Play. Rank. Get Discovered.'
        );

        const request = this.requestId;

        const tabs = el('div', 'wj-tabs');

        const filters = [
            ['global', 'Global'],
            ['country', 'USA'],
            ['region', this.options.region],
            ['available', 'Hire Talent'],
        ];

        for (const [id, label] of filters) {

            const tab = el(
                'button',
                'wj-tab',
                label
            );

            tab.type = 'button';

            tab.setAttribute(
                'aria-pressed',
                String(id === filter)
            );

            tab.onclick = () => this.open(id);

            tabs.appendChild(tab);
        }

        const list = el(
            'div',
            'wj-ranking-list'
        );

        list.setAttribute(
            'aria-live',
            'polite'
        );

        const actions = el('div', 'fs-row');

        actions.append(
            button(
                'MY PLAYER PROFILE',
                () => this.openAccount(),
                true
            ),

            button(
                'REFRESH',
                () => this.open()
            )
        );

        card.append(
            tabs,
            list,
            actions,
            el(
                'p',
                'fs-fine',
                'Rankings include verified completed shifts only. Simulation results are not professional forklift certifications.'
            )
        );

        if (!supabaseEnabled) {

            list.append(
                el(
                    'div',
                    'wj-empty',
                    'Online rankings are not configured yet.'
                )
            );

            return;
        }

        list.textContent =
            'Loading global rankings…';

        try {

            const players =
                await getLeaderboard({
                    region:
                        filter === 'region'
                            ? this.options.region
                            : null,

                    country:
                        ['region', 'country'].includes(filter)
                            ? this.options.country
                            : null,

                    openToWork:
                        filter === 'available',

                    limit: 100,
                });

            if (request !== this.requestId) {
                return;
            }

            list.replaceChildren();

            if (!players.length) {

                list.append(
                    el(
                        'div',
                        'wj-empty',
                        'No verified players in this category yet. Complete a shift and claim your place.'
                    )
                );

                return;
            }

            for (const player of players) {

                list.appendChild(
                    this._playerRow(player)
                );
            }

        } catch (error) {

            if (request !== this.requestId) {
                return;
            }

            list.textContent =
                error.message ||
                'Unable to load rankings.';
        }
    }

    _playerRow(player) {

        const row = el(
            'div',
            `wj-ranking-row${
                Number(player.rank) === 1
                    ? ' wj-first'
                    : ''
            }`
        );

        const rank = el(
            'div',
            'wj-rank',
            `#${player.rank}`
        );

        const details = el('div', 'wj-player');

        const name = el(
            'a',
            'wj-player-name',
            player.display_name
        );

        name.href = getProfileUrl(
            player.username
        );

        name.onclick = event => {

            if (
                event.ctrlKey ||
                event.metaKey ||
                event.shiftKey ||
                event.altKey
            ) {
                return;
            }

            event.preventDefault();

            this.openPlayer(
                player.username
            );
        };

        details.append(
            name,
            el(
                'span',
                'wj-player-location',
                [
                    player.city,
                    player.region,
                    player.country,
                ].filter(Boolean).join(', ')
            )
        );

        if (player.open_to_work) {

            details.append(
                el(
                    'span',
                    'wj-available',
                    '● Open to work'
                )
            );
        }

        const score = el(
            'div',
            'wj-ranking-score',
            player.best_score
        );

        const shifts = el(
            'div',
            'wj-ranking-shifts',
            player.completed_shifts
        );

        shifts.append(
            el('small', '', 'SHIFTS')
        );

        row.append(
            rank,
            details,
            score,
            shifts
        );

        return row;
    }

    async openAccount() {

        const card = this._show(
            'PLAYER ACCOUNT',
            'Create your gaming and recruitment identity.'
        );

        const request = this.requestId;

        const status = el(
            'p',
            'wj-status',
            'Loading account…'
        );

        card.append(status);

        try {

            const user = await getUser();

            if (request !== this.requestId) {
                return;
            }

            if (!user) {

                status.remove();

                return this._loginForm(card);
            }

            const profile = await getMyProfile();

            if (request !== this.requestId) {
                return;
            }

            status.remove();

            this._profileForm(
                card,
                profile || {}
            );

        } catch (error) {

            status.textContent = error.message;
        }
    }

    _loginForm(card) {

        const form = el('form', 'wj-form');

        const email = field(
            'Email address',
            'email',
            '',
            'email'
        );

        email.querySelector('input').required = true;

        const status = el(
            'p',
            'wj-status'
        );

        const submit = el(
            'button',
            'fs-btn fs-primary fs-full',
            'SEND SIGN-IN LINK'
        );

        submit.type = 'submit';

        form.append(
            email,
            submit,
            status
        );

        form.onsubmit = async event => {

            event.preventDefault();

            submit.disabled = true;

            status.textContent =
                'Sending your secure sign-in link…';

            try {

                const data = new FormData(form);

                await signIn(
                    data.get('email')
                );

                status.textContent =
                    'Check your email to sign in. Then reopen your player account.';

            } catch (error) {

                status.textContent =
                    error.message;

            } finally {

                submit.disabled = false;
            }
        };

        card.appendChild(form);
    }

    _profileForm(card, profile) {

        const form = el('form', 'wj-form');

        form.append(
            field(
                'Full name or display name',
                'display_name',
                profile.display_name || ''
            ),

            field(
                'Unique username',
                'username',
                profile.username || ''
            ),

            field(
                'City',
                'city',
                profile.city || ''
            ),

            field(
                'State / region code (e.g. GA)',
                'region',
                profile.region || ''
            ),

            field(
                'Country code',
                'country',
                profile.country || 'US'
            ),

            checkbox(
                'Make my player profile public and appear on verified leaderboards.',
                'public_profile',
                profile.public_profile
            ),

            checkbox(
                'I am open to warehouse job opportunities and recruiter inquiries.',
                'open_to_work',
                profile.open_to_work
            )
        );

        form.querySelector(
            '[name="display_name"]'
        ).required = true;

        form.querySelector(
            '[name="username"]'
        ).required = true;

        const status = el('p', 'wj-status');

        const save = el(
            'button',
            'fs-btn fs-primary fs-full',
            'SAVE PLAYER PROFILE'
        );

        save.type = 'submit';

        form.append(save, status);

        form.onsubmit = async event => {

            event.preventDefault();

            save.disabled = true;

            try {

                const data = new FormData(form);

                const saved = await saveProfile({
                    display_name:
                        data.get('display_name'),

                    username:
                        data.get('username'),

                    city:
                        data.get('city'),

                    region:
                        data.get('region'),

                    country:
                        data.get('country'),

                    public_profile:
                        data.has('public_profile'),

                    open_to_work:
                        data.has('open_to_work'),
                });

                status.textContent =
                    'Player profile saved.';

                this.options.onProfileSaved?.(
                    saved
                );

                if (saved.public_profile) {
                    await this.openPlayer(
                        saved.username
                    );
                }

            } catch (error) {

                status.textContent =
                    error.message;

            } finally {

                save.disabled = false;
            }
        };

        const actions = el('div', 'fs-row');

        actions.append(
            button(
                'RECRUITER INBOX',
                () => this.openInbox()
            ),

            button(
                'SIGN OUT',
                async () => {
                    try {
                        await signOut();
                        await this.openAccount();
                    } catch (error) {
                        status.textContent =
                            error.message;
                    }
                }
            )
        );

        card.append(
            form,
            actions,
            el(
                'p',
                'fs-fine',
                'Your email address is not displayed on your public profile.'
            )
        );
    }

    async openPlayer(username) {

        const card = this._show(
            'OPERATOR PROFILE',
            'Warehouse Jobz simulation performance.'
        );

        const request = this.requestId;

        const loading = el(
            'p',
            'wj-status',
            'Loading player profile…'
        );

        card.append(loading);

        try {

            const player =
                await getPublicProfile(username);

            if (request !== this.requestId) {
                return;
            }

            if (!player) {

                loading.textContent =
                    'This player profile is private or unavailable.';

                return;
            }

            loading.remove();

            const header = el(
                'div',
                'wj-profile-header'
            );

            const initials =
                player.display_name
                    .split(/\s+/)
                    .slice(0, 2)
                    .map(word => word[0])
                    .join('')
                    .toUpperCase();

            const avatar = el(
                'div',
                'wj-avatar',
                initials
            );

            const details = el('div');

            details.append(
                el(
                    'h2',
                    '',
                    player.display_name
                ),

                el(
                    'p',
                    'wj-player-location',
                    [
                        player.city,
                        player.region,
                        player.country,
                    ].filter(Boolean).join(', ')
                )
            );

            if (player.open_to_work) {

                details.append(
                    el(
                        'span',
                        'wj-available',
                        '● Open to work'
                    )
                );
            }

            header.append(
                avatar,
                details
            );

            const stats = el('div', 'wj-grid');

            stats.append(
                stat(
                    player.best_score ?? '—',
                    'Best score'
                ),

                stat(
                    player.completed_shifts,
                    'Verified shifts'
                ),

                stat(
                    player.total_xp,
                    'Total XP'
                )
            );

            const actions = el('div', 'fs-row');

            actions.append(
                button(
                    'SHARE PROFILE',
                    async () => {

                        const url = getProfileUrl(
                            player.username
                        );

                        try {

                            if (navigator.share) {

                                await navigator.share({
                                    title:
                                        player.display_name,
                                    url,
                                });

                            } else {

                                await navigator.clipboard
                                    .writeText(url);

                                shareStatus.textContent =
                                    'Profile link copied.';
                            }

                        } catch (error) {

                            if (error.name !== 'AbortError') {

                                shareStatus.textContent =
                                    url;
                            }
                        }
                    }
                )
            );

            if (player.open_to_work) {

                actions.append(
                    button(
                        'CONTACT CANDIDATE',
                        () => this.openInquiry(player),
                        true
                    )
                );
            }

            actions.append(
                button(
                    'LEADERBOARD',
                    () => this.open()
                )
            );

            const shareStatus = el(
                'p',
                'wj-status'
            );

            card.append(
                header,
                stats,
                el(
                    'p',
                    'fs-sub',
                    `Average verified safety score: ${
                        player.average_score ?? 'Not ranked yet'
                    }`
                ),
                actions,
                shareStatus,
                el(
                    'p',
                    'fs-fine',
                    'This profile contains simulation results, not verified employment history or forklift certification.'
                )
            );

        } catch (error) {

            loading.textContent =
                error.message;
        }
    }

    openInquiry(player) {

        const card = this._show(
            'CONTACT CANDIDATE',
            `Send a warehouse job opportunity to ${player.display_name}.`
        );

        const form = el('form', 'wj-form');

        const company = field(
            'Company name',
            'company'
        );

        company.querySelector('input').required = true;

        const message = el(
            'textarea',
            'wj-input'
        );

        message.name = 'message';
        message.placeholder =
            'Describe your warehouse job opportunity.';
        message.required = true;
        message.minLength = 10;
        message.maxLength = 2000;
        message.rows = 5;

        const submit = el(
            'button',
            'fs-btn fs-primary',
            'SEND INQUIRY'
        );

        submit.type = 'submit';

        const status = el('p', 'wj-status');

        form.append(
            company,
            message,
            submit,
            status
        );

        form.onsubmit = async event => {

            event.preventDefault();

            submit.disabled = true;

            try {

                const data = new FormData(form);

                await sendRecruiterInquiry({
                    username: player.username,
                    company: data.get('company'),
                    message: data.get('message'),
                });

                status.textContent =
                    'Your inquiry has been delivered to the player inbox.';

                form.reset();

            } catch (error) {

                status.textContent =
                    error.message;

            } finally {

                submit.disabled = false;
            }
        };

        card.appendChild(form);
    }

    async openInbox() {

        const card = this._show(
            'RECRUITER INBOX',
            'Warehouse employment inquiries.'
        );

        const request = this.requestId;

        const list = el(
            'div',
            'wj-ranking-list',
            'Loading inquiries…'
        );

        card.append(list);

        try {

            const messages =
                await getMyInquiries();

            if (request !== this.requestId) {
                return;
            }

            list.replaceChildren();

            if (!messages.length) {

                list.append(
                    el(
                        'p',
                        'wj-empty',
                        'No recruiter inquiries yet.'
                    )
                );

                return;
            }

            for (const item of messages) {

                const entry = el(
                    'div',
                    'wj-stat'
                );

                entry.append(
                    el('h3', '', item.company),
                    el('p', '', item.message),
                    el(
                        'small',
                        '',
                        new Date(
                            item.created_at
                        ).toLocaleDateString()
                    )
                );

                list.append(entry);
            }

        } catch (error) {

            list.textContent =
                error.message;
        }
    }

    dispose() {

        this.requestId++;

        this.overlay.removeEventListener(
            'keydown',
            this._keyHandler
        );

        this.overlay.remove();
    }
}

export default Leaderboard;
