
/* =========================================================
   WAREHOUSE JOBZ SIMULATOR
   Player Opportunities & Recruiter Dashboard
   ========================================================= */

import {
    supabase,
    supabaseEnabled,
    getUser,
    getMyProfile,
    signIn
} from '../services/supabase.js';

const node = (
    tag,
    text = '',
    className = ''
) => {

    const element =
        document.createElement(tag);

    element.textContent = text;

    element.className = className;

    return element;
};

const money = cents =>

    new Intl.NumberFormat(
        'en-US',
        {
            style: 'currency',
            currency: 'USD'
        }
    ).format(
        Number(cents || 0) / 100
    );

const cleanError = error =>

    error?.message ||
    'Unable to complete this request.';

const client = () => {

    if (!supabaseEnabled || !supabase) {

        throw new Error(
            'Online services are not configured.'
        );
    }

    return supabase;
};

const unwrap = ({ data, error }) => {

    if (error) throw error;

    return data;
};

export class Opportunities {

    constructor(root, options = {}) {

        this.root =
            root || document.body;

        this.options = options;

        this.sequence = 0;

        this.role = 'candidate';

        this.previousFocus = null;

        this.injectStyles();

        this.dialog = node(

            'dialog',

            '',

            'wj-opportunities'
        );

        this.dialog.setAttribute(

            'aria-label',

            'Warehouse Jobz Opportunities'
        );

        this.root.append(
            this.dialog
        );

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

    button(
        label,
        callback,
        className = ''
    ) {

        const button = node(

            'button',

            label,

            `wj-op-button ${className}`
        );

        button.type = 'button';

        button.onclick = async () => {

            try {

                await callback();

            } catch (error) {

                this.notice(
                    cleanError(error),
                    true
                );
            }
        };

        return button;
    }

    show(title, subtitle = '') {

        this.sequence++;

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

            'wj-op-header'
        );

        const brand = node('div');

        brand.append(

            node(
                'strong',
                'WAREHOUSE JOBZ',
                'wj-op-brand'
            ),

            node(
                'small',
                'PLAY TO GET HIRED'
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

        this.dialog.append(

            header,

            node('h1', title),

            node(
                'p',
                subtitle,
                'wj-op-muted'
            )
        );

        this.noticeElement = node(

            'div',

            '',

            'wj-op-notice'
        );

        this.noticeElement.hidden = true;

        this.noticeElement.setAttribute(

            'role',

            'status'
        );

        this.dialog.append(
            this.noticeElement
        );

        return this.sequence;
    }

    notice(message, error = false) {

        if (!this.noticeElement) return;

        this.noticeElement.hidden = false;

        this.noticeElement.textContent =
            message;

        this.noticeElement.className =

            error

                ? 'wj-op-notice error'

                : 'wj-op-notice success';
    }

    close() {

        this.sequence++;

        if (!this.isOpen) return;

        this.dialog.close();

        // Remove private contact information
        // from the DOM when the dialog closes.

        this.dialog.replaceChildren();

        this.options.onClose?.();

        this.previousFocus?.focus?.();
    }

    dispose() {

        this.close();

        this.dialog.remove();
    }

    /* =====================================================
       PLAYER / RECRUITER DASHBOARD
       ===================================================== */

    async open(role = this.role) {

        this.role =

            role === 'recruiter'

                ? 'recruiter'

                : 'candidate';

        const seq = this.show(

            this.role === 'candidate'

                ? 'MY JOB OPPORTUNITIES'

                : 'RECRUITER DASHBOARD',

            this.role === 'candidate'

                ? 'Your skills can open new career opportunities.'

                : 'Manage purchased candidate introductions.'
        );

        try {

            const user =
                await getUser();

            if (seq !== this.sequence) return;

            if (!user) {

                this.renderLogin();

                return;
            }

            const tabs = node(

                'nav',

                '',

                'wj-op-tabs'
            );

            tabs.append(

                this.button(

                    'Player Inbox',

                    () => this.open('candidate'),

                    this.role === 'candidate'

                        ? 'primary'

                        : ''
                ),

                this.button(

                    'Recruiter Dashboard',

                    () => this.open('recruiter'),

                    this.role === 'recruiter'

                        ? 'primary'

                        : ''
                ),

                this.button(

                    'Contact Settings',

                    () => this.openContactSettings()
                )
            );

            this.dialog.append(tabs);

            const loading = node(

                'p',

                'Loading opportunities…'
            );

            this.dialog.append(loading);

            const rows = unwrap(

                await client().rpc(

                    'get_my_opportunities',

                    {

                        p_role: this.role
                    }
                )
            ) || [];

            if (seq !== this.sequence) return;

            loading.remove();

            const summary = node(

                'div',

                '',

                'wj-op-summary'
            );

            const pending = rows.filter(

                row =>

                    row.payment_status === 'paid' &&

                    row.candidate_status === 'pending' &&

                    !this.isExpired(row)

            ).length;

            const accepted = rows.filter(

                row =>

                    row.payment_status === 'paid' &&

                    row.candidate_status === 'accepted'

            ).length;

            summary.append(

                this.metric(
                    'INTRODUCTIONS',
                    rows.length
                ),

                this.metric(
                    'PENDING',
                    pending
                ),

                this.metric(
                    'ACCEPTED',
                    accepted
                )
            );

            this.dialog.append(summary);

            if (!rows.length) {

                const empty = node(

                    'section',

                    '',

                    'wj-op-card'
                );

                empty.append(

                    node(
                        'h2',
                        'No opportunities yet'
                    ),

                    node(

                        'p',

                        this.role === 'candidate'

                            ? 'Enable recruitment, publish your anonymous profile and complete training missions.'

                            : 'Visit the leaderboard and select an available candidate.'
                    )
                );

                if (
                    this.role === 'recruiter' &&
                    this.options.onLeaderboard
                ) {

                    empty.append(

                        this.button(

                            'Browse Candidates',

                            () => {

                                this.close();

                                this.options
                                    .onLeaderboard();
                            },

                            'primary'
                        )
                    );
                }

                this.dialog.append(empty);

                return;
            }

            for (const opportunity of rows) {

                this.dialog.append(

                    this.renderOpportunity(
                        opportunity
                    )
                );
            }

            this.dialog.append(

                this.button(

                    'Refresh Opportunities',

                    () => this.open()
                )
            );

        } catch (error) {

            if (seq !== this.sequence) return;

            this.notice(
                cleanError(error),
                true
            );
        }
    }

    metric(label, value) {

        const item = node(

            'div',

            '',

            'wj-op-metric'
        );

        item.append(

            node('small', label),

            node('strong', String(value))
        );

        return item;
    }

    isExpired(opportunity) {

        return (

            opportunity.candidate_status ===
                'pending' &&

            opportunity.expires_at &&

            Date.parse(
                opportunity.expires_at
            ) <= Date.now()

        );
    }

    statusLabel(opportunity) {

        if (
            opportunity.payment_status ===
            'refunded'
        ) {

            return 'Refunded';
        }

        if (
            opportunity.payment_status ===
            'disputed'
        ) {

            return 'Payment disputed';
        }

        if (
            opportunity.payment_status !==
            'paid'
        ) {

            return 'Payment pending';
        }

        if (
            opportunity.candidate_status ===
            'accepted'
        ) {

            return 'Introduction accepted';
        }

        if (
            opportunity.candidate_status ===
            'declined'
        ) {

            return 'Candidate declined';
        }

        if (
            opportunity.candidate_status ===
            'expired' ||

            this.isExpired(opportunity)
        ) {

            return 'Response expired';
        }

        return 'Awaiting response';
    }

    renderOpportunity(opportunity) {

        const card = node(

            'article',

            '',

            'wj-op-card'
        );

        const status =
            this.statusLabel(opportunity);

        card.append(

            node(

                'span',

                status,

                'wj-op-status'
            ),

            node(

                'h2',

                opportunity.job_title
            ),

            node(

                'p',

                opportunity.company,

                'wj-op-company'
            )
        );

        const details = node(

            'div',

            '',

            'wj-op-details'
        );

        for (const [label, value] of [

            [
                'PAY RANGE',
                opportunity.pay_range
            ],

            [
                'LOCATION',
                opportunity.job_location
            ],

            [
                'SHIFT',
                opportunity.shift
            ],

            [
                'INTRODUCTION FEE',
                money(opportunity.amount_cents)
            ]

        ]) {

            const item = node('div');

            item.append(

                node('small', label),

                node(
                    'strong',
                    value || 'Not specified'
                )
            );

            details.append(item);
        }

        card.append(

            details,

            node(

                'p',

                opportunity.message,

                'wj-op-message'
            )
        );

        if (this.role === 'recruiter') {

            card.append(

                node(

                    'p',

                    `Candidate: ${opportunity.public_id}`,

                    'wj-op-muted'
                )
            );
        }

        const actions = node(

            'div',

            '',

            'wj-op-actions'
        );

        if (

            this.role === 'candidate' &&

            opportunity.payment_status ===
                'paid' &&

            opportunity.candidate_status ===
                'pending' &&

            !this.isExpired(opportunity)

        ) {

            const accept = this.button(

                'ACCEPT INTRODUCTION',

                () => this.respond(
                    opportunity,
                    true
                ),

                'accept'
            );

            const decline = this.button(

                'Decline Opportunity',

                () => this.respond(
                    opportunity,
                    false
                ),

                'secondary'
            );

            actions.append(
                accept,
                decline
            );

            card.append(

                node(

                    'small',

                    'Accepting shares your name and approved contact details with this recruiter.',

                    'wj-op-muted'
                )
            );
        }

        if (

            this.role === 'recruiter' &&

            opportunity.payment_status ===
                'paid' &&

            opportunity.candidate_status ===
                'accepted'

        ) {

            actions.append(

                this.button(

                    '🔓 VIEW CANDIDATE CONTACT',

                    () => this.unlock(
                        opportunity.id
                    ),

                    'primary'
                )
            );

        } else if (
            this.role === 'recruiter'
        ) {

            actions.append(

                node(

                    'p',

                    '🔒 Candidate contact information protected.',

                    'wj-op-muted'
                )
            );
        }

        if (

            opportunity.payment_status ===
                'paid' &&

            (

                opportunity.candidate_status ===
                    'declined' ||

                this.isExpired(opportunity)

            )

        ) {

            card.append(

                node(

                    'p',

                    'This introduction is no longer active. Recruiters may contact support for refund review.',

                    'wj-op-muted'
                )
            );
        }

        card.append(actions);

        card.append(

            node(

                'small',

                new Date(
                    opportunity.created_at
                ).toLocaleString(),

                'wj-op-muted'
            )
        );

        return card;
    }

    /* =====================================================
       CANDIDATE RESPONSE
       ===================================================== */

    async respond(opportunity, accept) {

        const seq = this.show(

            accept

                ? 'ACCEPT INTRODUCTION'

                : 'DECLINE OPPORTUNITY',

            opportunity.company
        );

        this.dialog.append(

            node(

                'p',

                accept

                    ? 'By accepting, you authorize this recruiter to view your full name and selected contact information.'

                    : 'Declining prevents this recruiter from unlocking your contact information.'
            )
        );

        const confirm = this.button(

            accept

                ? 'CONFIRM AND SHARE CONTACT'

                : 'CONFIRM DECLINE',

            async () => {

                confirm.disabled = true;

                try {

                    unwrap(

                        await client().rpc(

                            'respond_to_opportunity',

                            {

                                p_opportunity_id:
                                    opportunity.id,

                                p_accept:
                                    accept
                            }
                        )
                    );

                    if (
                        seq !== this.sequence
                    ) return;

                    await this.open(
                        'candidate'
                    );

                    this.notice(

                        accept

                            ? 'Introduction accepted. Your approved contact information is now available to the recruiter.'

                            : 'Opportunity declined.'
                    );

                } catch (error) {

                    if (
                        seq !== this.sequence
                    ) return;

                    this.notice(
                        cleanError(error),
                        true
                    );

                    confirm.disabled = false;
                }
            },

            accept

                ? 'accept'

                : 'secondary'
        );

        this.dialog.append(

            confirm,

            this.button(

                'Cancel',

                () => this.open('candidate'),

                'secondary'
            )
        );
    }

    /* =====================================================
       UNLOCKED CANDIDATE CONTACT
       ===================================================== */

    async unlock(opportunityId) {

        const seq = this.show(

            'CANDIDATE CONTACT',

            'Authorized recruiter access'
        );

        try {

            const {

                data,

                error

            } = await client().functions.invoke(

                'unlock-candidate',

                {

                    body: {

                        opportunity_id:
                            opportunityId
                    }
                }
            );

            if (seq !== this.sequence) return;

            if (error || !data?.candidate) {

                throw new Error(

                    'Contact access is unavailable. Confirm payment and candidate approval.'
                );
            }

            const candidate =
                data.candidate;

            const card = node(

                'section',

                '',

                'wj-op-card'
            );

            card.append(

                node(

                    'span',

                    'CONTACT ACCESS APPROVED',

                    'wj-op-status'
                ),

                node(

                    'h2',

                    candidate.display_name
                ),

                node(

                    'p',

                    [
                        candidate.city,
                        candidate.region
                    ].filter(Boolean).join(', ')
                )
            );

            const fields = [

                [
                    'Email',
                    candidate.email
                ],

                [
                    'Mobile number',
                    candidate.phone
                ],

                [
                    'Warehouse affiliation',
                    candidate.warehouse
                ]
            ];

            for (const [label, value] of fields) {

                const row = node(

                    'div',

                    '',

                    'wj-op-contact'
                );

                row.append(

                    node(
                        'small',
                        label
                    ),

                    node(

                        'strong',

                        value ||
                        'Not shared by candidate'
                    )
                );

                if (

                    value &&

                    label !== 'Warehouse affiliation'

                ) {

                    row.append(

                        this.button(

                            'Copy',

                            async () => {

                                await navigator.clipboard
                                    .writeText(value);

                                this.notice(
                                    `${label} copied.`
                                );
                            }
                        )
                    );
                }

                card.append(row);
            }

            this.dialog.append(

                card,

                node(

                    'p',

                    'Use this information only for the approved recruitment opportunity. Do not resell or publicly distribute candidate information.',

                    'wj-op-muted'
                ),

                this.button(

                    'Back to Recruiter Dashboard',

                    () => this.open('recruiter')
                )
            );

        } catch (error) {

            if (seq !== this.sequence) return;

            this.notice(
                cleanError(error),
                true
            );
        }
    }

    /* =====================================================
       PRIVATE CONTACT SETTINGS
       ===================================================== */

    async openContactSettings() {

        const seq = this.show(

            'RECRUITMENT SETTINGS',

            'Control what recruiters can access.'
        );

        try {

            const user =
                await getUser();

            if (seq !== this.sequence) return;

            if (!user) {

                this.renderLogin();

                return;
            }

            const profile =
                await getMyProfile();

            if (seq !== this.sequence) return;

            if (!profile) {

                this.notice(

                    'Create your player profile before enabling recruitment.',

                    true
                );

                if (this.options.onProfile) {

                    this.dialog.append(

                        this.button(

                            'Create Player Profile',

                            () => {

                                this.close();

                                this.options
                                    .onProfile();
                            },

                            'primary'
                        )
                    );
                }

                return;
            }

            const settings = unwrap(

                await client()

                    .from('candidate_contacts')

                    .select('*')

                    .eq('player_id', user.id)

                    .maybeSingle()

            ) || {};

            if (seq !== this.sequence) return;

            const form = node(

                'form',

                '',

                'wj-op-form'
            );

            const fields = [

                {

                    name: 'email',

                    label: 'Recruitment email',

                    type: 'email',

                    value:
                        settings.email ||
                        user.email ||
                        '',

                    maxLength: 254
                },

                {

                    name: 'phone',

                    label: 'Mobile number (optional)',

                    type: 'tel',

                    value:
                        settings.phone || '',

                    maxLength: 40
                },

                {

                    name: 'metro_area',

                    label: 'Public metro area (optional)',

                    type: 'text',

                    value:
                        profile.metro_area || '',

                    maxLength: 80
                }
            ];

            for (const field of fields) {

                const label = node(

                    'label',

                    field.label
                );

                const input = node('input');

                input.name = field.name;

                input.type = field.type;

                input.value = field.value;

                input.maxLength =
                    field.maxLength;

                label.append(input);

                form.append(label);
            }

            const permissions = [

                [

                    'recruitment_enabled',

                    'Allow recruiters to request introductions.',

                    Boolean(
                        settings.recruitment_enabled
                    )
                ],

                [

                    'share_email',

                    'Share my recruitment email after I accept an introduction.',

                    settings.share_email ?? true
                ],

                [

                    'share_phone',

                    'Share my mobile number after I accept an introduction.',

                    Boolean(
                        settings.share_phone
                    )
                ],

                [

                    'share_warehouse',

                    'Share my warehouse affiliation after I accept an introduction.',

                    Boolean(
                        settings.share_warehouse
                    )
                ]
            ];

            for (
                const [name, text, checked]
                of permissions
            ) {

                const label = node(

                    'label',

                    '',

                    'wj-op-checkbox'
                );

                const input = node('input');

                input.type = 'checkbox';

                input.name = name;

                input.checked = checked;

                label.append(

                    input,

                    node('span', text)
                );

                form.append(label);
            }

            form.append(

                node(

                    'p',

                    'Your full name is shared only with recruiters whose paid introductions you accept. Turning off recruitment prevents future contact retrieval, but cannot erase information already viewed.',

                    'wj-op-muted'
                )
            );

            const submit = node(

                'button',

                'SAVE RECRUITMENT SETTINGS',

                'wj-op-button primary'
            );

            submit.type = 'submit';

            form.append(submit);

            form.onsubmit = async event => {

                event.preventDefault();

                submit.disabled = true;

                try {

                    const data =
                        new FormData(form);

                    const email = String(

                        data.get('email') || ''

                    ).trim();

                    const phone = String(

                        data.get('phone') || ''

                    ).trim();

                    const enabled =
                        data.has(
                            'recruitment_enabled'
                        );

                    const shareEmail =
                        data.has('share_email');

                    const sharePhone =
                        data.has('share_phone');

                    if (

                        enabled &&

                        !(

                            (shareEmail && email) ||

                            (sharePhone && phone)

                        )

                    ) {

                        throw new Error(

                            'Provide at least one contact method and authorize its sharing.'
                        );
                    }

                    unwrap(

                        await client()

                            .from('candidate_contacts')

                            .upsert({

                                player_id:
                                    user.id,

                                email,

                                phone,

                                recruitment_enabled:
                                    enabled,

                                share_email:
                                    shareEmail,

                                share_phone:
                                    sharePhone,

                                share_warehouse:

                                    data.has(
                                        'share_warehouse'
                                    ),

                                updated_at:

                                    new Date()
                                        .toISOString()
                            })
                    );

                    unwrap(

                        await client()

                            .from('profiles')

                            .update({

                                metro_area:

                                    String(

                                        data.get(
                                            'metro_area'
                                        ) || ''

                                    ).trim(),

                                open_to_work:
                                    enabled

                            })

                            .eq('id', user.id)
                    );

                    if (
                        seq !== this.sequence
                    ) return;

                    this.notice(

                        enabled &&
                        !profile.public_profile

                            ? 'Settings saved. Publish your anonymous player profile to appear in recruiter searches.'

                            : 'Recruitment settings saved.'
                    );

                } catch (error) {

                    if (
                        seq !== this.sequence
                    ) return;

                    this.notice(

                        cleanError(error),

                        true
                    );

                } finally {

                    submit.disabled = false;
                }
            };

            this.dialog.append(

                form,

                this.button(

                    'Back to Opportunities',

                    () => this.open('candidate')
                )
            );

        } catch (error) {

            if (seq !== this.sequence) return;

            this.notice(

                cleanError(error),

                true
            );
        }
    }

    /* =====================================================
       SIGN IN
       ===================================================== */

    renderLogin() {

        const seq = this.sequence;

        const form = node(

            'form',

            '',

            'wj-op-form'
        );

        const label = node(

            'label',

            'Email address'
        );

        const email = node('input');

        email.type = 'email';

        email.required = true;

        email.autocomplete = 'email';

        label.append(email);

        const submit = node(

            'button',

            'SEND SECURE SIGN-IN LINK',

            'wj-op-button primary'
        );

        submit.type = 'submit';

        form.append(

            label,

            submit
        );

        form.onsubmit = async event => {

            event.preventDefault();

            submit.disabled = true;

            try {

                await signIn(
                    email.value
                );

                if (
                    seq !== this.sequence
                ) return;

                this.notice(

                    'Check your email for your secure sign-in link.'
                );

            } catch (error) {

                if (
                    seq !== this.sequence
                ) return;

                this.notice(

                    cleanError(error),

                    true
                );

            } finally {

                submit.disabled = false;
            }
        };

        this.dialog.append(form);
    }

    /* =====================================================
       RESPONSIVE STYLES
       ===================================================== */

    injectStyles() {

        if (

            document.getElementById(

                'wj-opportunities-styles'
            )

        ) return;

        const style = node('style');

        style.id =
            'wj-opportunities-styles';

        style.textContent = `

            .wj-opportunities {
                position: fixed;
                inset: 0;
                margin: auto;
                width: min(800px, 96vw);
                max-width: 96vw;
                max-height: 92dvh;
                padding: 24px;
                background: #10151c;
                color: #f8fafc;
                border: 1px solid #374151;
                border-radius: 18px;
                overflow-y: auto;
                overscroll-behavior: contain;
                touch-action: pan-y;
                font-family: system-ui, sans-serif;
                box-sizing: border-box;
            }

            .wj-opportunities::backdrop {
                background: rgba(0,0,0,.85);
            }

            .wj-opportunities * {
                box-sizing: border-box;
            }

            .wj-opportunities h1 {
                font-size: clamp(24px,5vw,38px);
                color: #facc15;
                margin: 22px 0 10px;
                font-weight: 900;
            }

            .wj-opportunities h2 {
                font-size: 21px;
                margin: 12px 0 6px;
            }

            .wj-opportunities p {
                line-height: 1.6;
                margin: 8px 0;
                overflow-wrap: anywhere;
            }

            .wj-op-header {
                display: flex;
                justify-content: space-between;
                align-items: center;
                gap: 12px;
                border-bottom: 1px solid #344052;
                padding-bottom: 16px;
            }

            .wj-op-header small {
                display: block;
                color: #94a3b8;
                font-size: 10px;
                letter-spacing: 3px;
            }

            .wj-op-brand {
                display: block;
                color: #facc15;
                font-size: 23px;
                font-weight: 900;
            }

            .wj-op-muted {
                color: #aab4c4;
                font-size: 12px;
                line-height: 1.6;
            }

            .wj-op-button {
                min-height: 46px;
                padding: 12px 16px;
                border: 1px solid #405069;
                border-radius: 10px;
                background: #263141;
                color: #fff;
                font-size: 13px;
                font-weight: 800;
                cursor: pointer;
                touch-action: manipulation;
            }

            .wj-op-button.primary {
                background: #facc15;
                border-color: #facc15;
                color: #111827;
            }

            .wj-op-button.accept {
                background: #15803d;
                border-color: #22c55e;
                color: #fff;
            }

            .wj-op-button.secondary {
                background: transparent;
            }

            .wj-op-button:disabled {
                opacity: .5;
                cursor: default;
            }

            .wj-op-button:focus-visible,
            .wj-op-form input:focus-visible {
                outline: 3px solid #facc15;
                outline-offset: 2px;
            }

            .wj-op-tabs,
            .wj-op-actions {
                display: flex;
                flex-wrap: wrap;
                gap: 8px;
                margin: 16px 0;
            }

            .wj-op-summary {
                display: grid;
                grid-template-columns:
                    repeat(3,minmax(0,1fr));
                gap: 10px;
                margin: 18px 0;
            }

            .wj-op-metric {
                padding: 14px 8px;
                text-align: center;
                background: #202936;
                border-radius: 12px;
            }

            .wj-op-metric small {
                display: block;
                color: #94a3b8;
                font-size: 10px;
            }

            .wj-op-metric strong {
                display: block;
                color: #facc15;
                font-size: 26px;
                margin-top: 8px;
            }

            .wj-op-card {
                background: #202936;
                border: 1px solid #344052;
                border-radius: 14px;
                padding: 18px;
                margin: 14px 0;
            }

            .wj-op-company {
                color: #cbd5e1;
                font-size: 14px;
            }

            .wj-op-status {
                display: inline-block;
                color: #86efac;
                background: #172f29;
                border-radius: 6px;
                padding: 7px 10px;
                font-size: 10px;
                font-weight: 800;
                text-transform: uppercase;
            }

            .wj-op-details {
                display: grid;
                grid-template-columns:
                    repeat(2,minmax(0,1fr));
                gap: 16px;
                padding: 16px 0;
                margin: 10px 0;
                border-top: 1px solid #344052;
                border-bottom: 1px solid #344052;
            }

            .wj-op-details small,
            .wj-op-contact small {
                display: block;
                color: #94a3b8;
                font-size: 10px;
                margin-bottom: 6px;
            }

            .wj-op-details strong {
                font-size: 14px;
                overflow-wrap: anywhere;
            }

            .wj-op-message {
                white-space: pre-wrap;
                overflow-wrap: anywhere;
            }

            .wj-op-contact {
                padding: 16px 0;
                border-bottom: 1px solid #344052;
                overflow-wrap: anywhere;
            }

            .wj-op-contact strong {
                display: block;
                margin-bottom: 8px;
            }

            .wj-op-form {
                display: grid;
                gap: 18px;
                margin: 20px 0;
            }

            .wj-op-form label {
                display: flex;
                flex-direction: column;
                gap: 8px;
                color: #cbd5e1;
                font-size: 14px;
            }

            .wj-op-form input:not([type="checkbox"]) {
                width: 100%;
                min-height: 48px;
                padding: 12px;
                background: #0b1018;
                color: #fff;
                border: 1px solid #405069;
                border-radius: 10px;
                font-size: 16px;
            }

            .wj-op-form .wj-op-checkbox {
                flex-direction: row;
                align-items: flex-start;
                line-height: 1.5;
            }

            .wj-op-checkbox input {
                width: 20px;
                height: 20px;
                flex-shrink: 0;
                accent-color: #facc15;
            }

            .wj-op-notice {
                padding: 14px;
                margin: 12px 0;
                border-radius: 10px;
                overflow-wrap: anywhere;
            }

            .wj-op-notice.success {
                background: #14532d;
                color: #dcfce7;
            }

            .wj-op-notice.error {
                background: #7f1d1d;
                color: #fee2e2;
            }

            @media(max-width: 600px) {

                .wj-opportunities {
                    width: 100vw;
                    max-width: 100vw;
                    height: 100dvh;
                    max-height: 100dvh;
                    border-radius: 0;
                    padding: 14px;
                    padding-top:
                        max(14px,env(safe-area-inset-top));
                    padding-bottom:
                        max(14px,env(safe-area-inset-bottom));
                }

                .wj-op-actions {
                    flex-direction: column;
                }

                .wj-op-actions button {
                    width: 100%;
                }

                .wj-op-card {
                    padding: 14px;
                }

                .wj-op-metric strong {
                    font-size: 22px;
                }
            }
        `;

        document.head.append(style);
    }
}

export default Opportunities;
