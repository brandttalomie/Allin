
    (() => {
      const STORAGE_KEY = 'claims-v2-overhauled-state';
      const THEME_KEY = 'claims-v2-theme';
      const SHELL_UI_KEY = 'claims-v2-shell-ui';

      const LOSS_TYPES = ['water', 'wind', 'hail'];
      const TABS = [
        { id: 'main', label: 'Main Page' },
        { id: 'intake', label: 'Intake' },
        { id: 'claims', label: 'Claims' },
        { id: 'customization', label: 'Customization' },
        { id: 'hall', label: 'Hall of Fame' },
        { id: 'manager', label: 'Manager Controls' }
      ];

      const BASE_STEPS = [
        {
          id: 'assignment',
          label: 'Assignment & Coverage Setup',
          description: 'Establish ownership of the file, confirm policy information, and set the handling plan.',
          items: [
            { id: 'ack-assignment', label: 'Reviewed assignment and policy summary' },
            { id: 'verify-coverages', label: 'Verified applicable coverages and limits' },
            { id: 'set-plan', label: 'Set handling plan and immediate next steps' }
          ]
        },
        {
          id: 'contact',
          label: 'Initial Contact',
          description: 'Document contact efforts, expectations, and the first handling conversation.',
          items: [
            { id: 'attempt-contact', label: 'Attempted or completed initial contact' },
            { id: 'discussed-process', label: 'Explained claim process and next steps' },
            { id: 'captured-concerns', label: 'Captured insured concerns or expectations' }
          ]
        },
        {
          id: 'inspection',
          label: 'Inspection & Damage Review',
          description: 'Capture the field view of the loss, what was observed, and what support was requested.',
          items: [
            { id: 'scheduled-inspection', label: 'Scheduled or completed inspection' },
            { id: 'converge-updated', label: 'Added claim into Converge after phone-set inspection' },
            { id: 'documented-damages', label: 'Documented damages and affected areas' },
            { id: 'requested-support', label: 'Requested photos, invoices, or supporting documents' }
          ]
        },
        {
          id: 'estimate',
          label: 'Estimate / Mitigation / Evaluation',
          description: 'Track repair direction, mitigation, and evaluation activity.',
          items: [
            { id: 'reviewed-estimate', label: 'Reviewed estimate, mitigation, or repair scope' },
            { id: 'identified-gaps', label: 'Identified open items or estimate questions' },
            { id: 'communicated-eval', label: 'Communicated evaluation status to insured' }
          ]
        },
        {
          id: 'resolution',
          label: 'Coverage Position & Resolution',
          description: 'Document the claim decision, payment or denial position, and closure readiness.',
          items: [
            { id: 'coverage-discussed', label: 'Discussed coverage position or pending decision' },
            { id: 'payment-status', label: 'Documented payment, denial, or settlement status' },
            { id: 'closure-ready', label: 'Claim file reviewed for closure readiness' }
          ]
        }
      ];

      const PHRASE_LIBRARY = {
        water: {
          'ack-assignment': { prefix: 'Assignment review:', canned: 'I reviewed the assignment, policy information, and reported loss facts before moving the file forward.', suffix: '' },
          'verify-coverages': { prefix: 'Coverage review:', canned: 'I reviewed the available coverages and limits to make sure the handling plan matched the policy.', suffix: '' },
          'set-plan': { prefix: 'Handling plan:', canned: 'I set the initial handling plan, including contact, inspection scheduling, and needed documents.', suffix: '' },
          'attempt-contact': { prefix: 'Initial contact:', canned: 'I made prompt initial contact with the insured to acknowledge the claim and start handling.', suffix: '' },
          'discussed-process': { prefix: 'Process discussion:', canned: 'I explained the claim process, what to expect from the inspection, and what would be needed next.', suffix: '' },
          'captured-concerns': { prefix: 'Insured concerns:', canned: 'I documented the insured’s concerns about damage progression, mitigation, and follow-up expectations.', suffix: '' },
          'scheduled-inspection': { prefix: 'Inspection status:', canned: 'Inspection timing was addressed and the field visit was scheduled or completed as needed.', suffix: '' },
          'converge-updated': { prefix: 'System update:', canned: 'After the inspection was set over the phone, the claim setup and appointment details were added into the Converge system.', suffix: '' },
          'documented-damages': { prefix: 'Damage observations:', canned: 'I documented the affected areas and materials, including any concern for hidden moisture or spread.', suffix: '' },
          'requested-support': { prefix: 'Supporting documents:', canned: 'I requested photos, mitigation records, invoices, and any available plumbing or repair information.', suffix: '' },
          'reviewed-estimate': { prefix: 'Evaluation:', canned: 'I reviewed mitigation activity, repair scope, and estimate considerations as part of the evaluation.', suffix: '' },
          'identified-gaps': { prefix: 'Open items:', canned: 'I noted the remaining information needed to complete the evaluation, including missing invoices or scope clarification.', suffix: '' },
          'communicated-eval': { prefix: 'Status update:', canned: 'I updated the insured on evaluation status and what is still needed before the file can be finalized.', suffix: '' },
          'coverage-discussed': { prefix: 'Coverage position:', canned: 'I documented the current coverage position based on the facts and documentation available at this stage.', suffix: '' },
          'payment-status': { prefix: 'Resolution:', canned: 'I documented the current payment, denial, or settlement status and the basis for that position.', suffix: '' },
          'closure-ready': { prefix: 'Closure review:', canned: 'I reviewed the file for completion of key handling steps before closure.', suffix: '' }
        },
        wind: {
          'ack-assignment': { prefix: 'Assignment review:', canned: 'I reviewed the assignment, available loss details, and applicable policy information prior to field handling.', suffix: '' },
          'verify-coverages': { prefix: 'Coverage review:', canned: 'Applicable wind-related coverages and limits were reviewed to guide evaluation and communication.', suffix: '' },
          'set-plan': { prefix: 'Handling plan:', canned: 'Immediate handling steps were set, including contact, inspection, and supporting document collection.', suffix: '' },
          'attempt-contact': { prefix: 'Initial contact:', canned: 'I made prompt contact with the insured to acknowledge the wind claim and explain the next steps.', suffix: '' },
          'discussed-process': { prefix: 'Process discussion:', canned: 'I explained the claim process, inspection expectations, and what information would help move the file forward.', suffix: '' },
          'captured-concerns': { prefix: 'Insured concerns:', canned: 'I documented the insured’s concerns about wind-related damage, roof exposure, and timing of repairs.', suffix: '' },
          'scheduled-inspection': { prefix: 'Inspection status:', canned: 'I documented inspection scheduling or completion to support timely field evaluation.', suffix: '' },
          'converge-updated': { prefix: 'System update:', canned: 'After the inspection was set over the phone, the claim setup and appointment details were added into the Converge system.', suffix: '' },
          'documented-damages': { prefix: 'Damage observations:', canned: 'Observed or reported wind damage was documented, including affected roofing, elevations, and collateral concerns.', suffix: '' },
          'requested-support': { prefix: 'Supporting documents:', canned: 'I requested photos, contractor input, invoices, and any relevant prior repair information.', suffix: '' },
          'reviewed-estimate': { prefix: 'Evaluation:', canned: 'Estimate scope and repair considerations were reviewed in relation to observed wind damage.', suffix: '' },
          'identified-gaps': { prefix: 'Open items:', canned: 'I noted any gaps in documentation or scope requiring follow-up before evaluation could be finalized.', suffix: '' },
          'communicated-eval': { prefix: 'Status update:', canned: 'I updated the insured on evaluation status and the next steps toward resolution.', suffix: '' },
          'coverage-discussed': { prefix: 'Coverage position:', canned: 'Coverage considerations were addressed based on available facts, policy language, and documented damage.', suffix: '' },
          'payment-status': { prefix: 'Resolution:', canned: 'I documented the current payment, denial, or settlement status along with the related communication.', suffix: '' },
          'closure-ready': { prefix: 'Closure review:', canned: 'The file was reviewed to confirm major handling steps were complete before closure.', suffix: '' }
        },
        hail: {
          'ack-assignment': { prefix: 'Assignment review:', canned: 'I reviewed assignment details, claim facts, and policy information prior to beginning handling.', suffix: '' },
          'verify-coverages': { prefix: 'Coverage review:', canned: 'Applicable hail-related coverages and limits were reviewed as part of claim setup.', suffix: '' },
          'set-plan': { prefix: 'Handling plan:', canned: 'Initial handling direction was established, including contact, inspection planning, and evidence collection.', suffix: '' },
          'attempt-contact': { prefix: 'Initial contact:', canned: 'I completed or attempted prompt first contact to acknowledge the hail loss and set expectations.', suffix: '' },
          'discussed-process': { prefix: 'Process discussion:', canned: 'I explained the claim process and the expected next steps to the insured.', suffix: '' },
          'captured-concerns': { prefix: 'Insured concerns:', canned: 'I documented insured concerns regarding roof impact, exterior damage, and scheduling needs.', suffix: '' },
          'scheduled-inspection': { prefix: 'Inspection status:', canned: 'Inspection was scheduled or completed to evaluate possible hail impacts and related damage.', suffix: '' },
          'converge-updated': { prefix: 'System update:', canned: 'After the inspection was set over the phone, the claim setup and appointment details were added into the Converge system.', suffix: '' },
          'documented-damages': { prefix: 'Damage observations:', canned: 'Reported or observed hail impacts were documented, including roofing, elevations, and exterior components.', suffix: '' },
          'requested-support': { prefix: 'Supporting documents:', canned: 'I requested photos, prior roof history, contractor information, and any supporting repair records.', suffix: '' },
          'reviewed-estimate': { prefix: 'Evaluation:', canned: 'Estimate and repair scope were reviewed in relation to documented hail impacts.', suffix: '' },
          'identified-gaps': { prefix: 'Open items:', canned: 'Any needed follow-up items or supporting information were noted for completion of evaluation.', suffix: '' },
          'communicated-eval': { prefix: 'Status update:', canned: 'I provided an update on evaluation progress and remaining items needed to resolve the file.', suffix: '' },
          'coverage-discussed': { prefix: 'Coverage position:', canned: 'Coverage considerations were documented based on policy information and current claim facts.', suffix: '' },
          'payment-status': { prefix: 'Resolution:', canned: 'The note captures current payment, denial, or settlement status and related communication.', suffix: '' },
          'closure-ready': { prefix: 'Closure review:', canned: 'The claim file was reviewed for completion and readiness before closure.', suffix: '' }
        }
      };

      const mockClaims = [
        makeMockClaim({
          insuredName: 'Sarah Whitman', claimNumber: 'CLM-2026-1001', policyNumber: 'POL-884512', lossType: 'water', policyType: 'HO-3',
          lossDate: '2026-03-08', assignmentDate: '2026-03-09', contactDate: '2026-03-09', inspectionDate: '2026-03-10', paymentDate: '2026-03-14',
          phone: '(704) 555-0182', email: 'sarah.whitman@email.com', address: '2817 Maple Grove Rd, Charlotte, NC',
          limits: { covA: '$350,000', covB: '$35,000', covC: '$175,000', covD: '$70,000' },
          status: 'Open', starred: true, featured: true, featuredTag: 'Documentation', featuredReason: 'Strong contact cadence, clean field observations, and clear mitigation documentation.',
          description: 'Kitchen supply line failed overnight. Water affected ceiling below, cabinets, and hardwood flooring.',
          concerns: 'Insured concerned about mold growth and preserving contents in adjacent pantry.', nextAction: 'Confirm final mitigation invoice and evaluate repair scope after dry-out.',
          completed: ['ack-assignment','verify-coverages','set-plan','attempt-contact','discussed-process','captured-concerns','scheduled-inspection','documented-damages','requested-support','reviewed-estimate'],
          stepNotes: {
            assignment: 'Reviewed policy summary, confirmed dwelling and ALE limits, and mapped a water-loss handling plan before first outreach.',
            contact: 'Reached insured same day. She advised plumber stopped active leak and mitigation vendor was en route. Expectations were set for inspection timing and documentation needs.',
            inspection: 'Observed staining and moisture to kitchen ceiling and lower-level ceiling below. Cabinets and portions of flooring affected. Requested mitigation logs, plumber invoice, and photos taken before tear-out.',
            estimate: 'Dry-out is underway. Initial mitigation appears reasonable. Waiting on final invoice and post-mitigation scope before final estimate review.'
          },
          extraNotes: {
            contact: 'Insured appreciated same-day callback and asked for text updates as repairs progress.',
            inspection: 'No visible exterior source. Cause appears consistent with interior plumbing failure.'
          }
        }),
        makeMockClaim({
          insuredName: 'Marcus Holloway', claimNumber: 'CLM-2026-1002', policyNumber: 'POL-884877', lossType: 'wind', policyType: 'HO-5',
          lossDate: '2026-03-12', assignmentDate: '2026-03-12', contactDate: '2026-03-13', inspectionDate: '', paymentDate: '',
          phone: '(980) 555-0110', email: 'mholloway@email.com', address: '913 Cedar Hill Dr, Concord, NC',
          limits: { covA: '$420,000', covB: '$42,000', covC: '$210,000', covD: '$84,000' },
          status: 'Pending', starred: true, featured: false,
          description: 'Wind event reportedly lifted rear slope shingles and damaged a fence panel and patio screen.',
          concerns: 'Insured wants to avoid interior leak development before weekend storms.', nextAction: 'Lock inspection date and verify temporary repair status.',
          completed: ['ack-assignment','verify-coverages','set-plan','attempt-contact','discussed-process','captured-concerns'],
          stepNotes: {
            assignment: 'Reviewed assignment same day and confirmed the file involves a reported wind loss with possible roof and fence damage.',
            contact: 'Spoke with insured the next morning. He reported missing shingles on the rear slope and concern over additional rain exposure. Discussed temporary protection and inspection scheduling.'
          },
          extraNotes: {
            contact: 'Insured said contractor can meet on site if 24-hour notice is provided.'
          }
        }),
        makeMockClaim({
          insuredName: 'Olivia Bennett', claimNumber: 'CLM-2026-1003', policyNumber: 'POL-885190', lossType: 'hail', policyType: 'HO-3',
          lossDate: '2026-03-05', assignmentDate: '2026-03-06', contactDate: '2026-03-06', inspectionDate: '2026-03-07', paymentDate: '',
          phone: '(336) 555-0196', email: 'obennett@email.com', address: '44 Stone Ridge Ln, Winston-Salem, NC',
          limits: { covA: '$310,000', covB: '$31,000', covC: '$155,000', covD: '$62,000' },
          status: 'Open', starred: false, featured: false,
          description: 'Hail storm reported to have impacted roof, gutters, and rear window screens.',
          concerns: 'Insured has questions about roof age and whether collateral items are included.', nextAction: 'Review estimate differences and communicate coverage position after final scope review.',
          completed: ['ack-assignment','verify-coverages','set-plan','attempt-contact','discussed-process','captured-concerns','scheduled-inspection','documented-damages','requested-support','reviewed-estimate','identified-gaps','communicated-eval'],
          stepNotes: {
            assignment: 'Reviewed assignment and policy information before contact. Identified likely need for roof and exterior evaluation.',
            contact: 'Reached insured same day and explained claim process, inspection flow, and likely documentation requests.',
            inspection: 'Inspected roof and exterior elevations. Noted hail-related impacts to soft metals and several roof test areas. Requested prior roof history and contractor estimate for comparison.',
            estimate: 'Compared available scope items and identified a few differences in line items and quantity assumptions that still require reconciliation.'
          },
          extraNotes: {
            estimate: 'Need final decision on detached screen enclosure item.'
          }
        })
      ];

      let state = loadState() || {
        claims: mockClaims,
        activeTab: 'main',
        activeClaimId: mockClaims[0].id,
        thresholds: defaultThresholds(),
        customization: structuredClone(PHRASE_LIBRARY),
        selectedCustomKey: 'water::ack-assignment',
        futureMetrics: [
          { name: 'Estimate turnaround', description: 'Placeholder for estimate SLA once target data is available.' },
          { name: 'Payment timeliness', description: 'Placeholder for payment issuance metric.' }
        ],
        ui: { openSteps: {}, claimSort: 'recent', claimStatusFilter: 'all', managerCollapse: {}, hallEditingId: '', hallDraftPhotos: [] },
        npsDataText: 'Positive survey themes: prompt callbacks, empathy, clear explanations, easy status updates, fast payment, and strong ownership of next steps. Negative themes: no return call, confusion on coverage, slow payment, lack of updates.',
        npsInsights: [],
        managerStepNotes: {},
        initialReviewTemplates: defaultInitialReviewTemplates(),
        selectedInitialReviewTemplate: 'standard',
        hallOfFame: []
      };

      if (!state.customization) state.customization = structuredClone(PHRASE_LIBRARY);
      Object.keys(PHRASE_LIBRARY).forEach(lossType => {
        state.customization[lossType] = { ...(PHRASE_LIBRARY[lossType] || {}), ...(state.customization[lossType] || {}) };
      });
      state.thresholds = migrateThresholds(state.thresholds);
      if (!Array.isArray(state.futureMetrics)) state.futureMetrics = [
        { name: 'Estimate turnaround', description: 'Placeholder for estimate SLA once target data is available.' },
        { name: 'Payment timeliness', description: 'Placeholder for payment issuance metric.' }
      ];
      if (!state.activeClaimId && state.claims[0]) state.activeClaimId = state.claims[0].id;
      if (!state.ui) state.ui = { openSteps: {}, claimSort: 'recent', claimStatusFilter: 'all', managerCollapse: {}, hallEditingId: '', hallDraftPhotos: [] };
      if (!state.ui.openSteps) state.ui.openSteps = {};
      if (!state.ui.claimSort) state.ui.claimSort = 'recent';
      if (!state.ui.claimStatusFilter) state.ui.claimStatusFilter = 'all';
      if (!state.ui.managerCollapse) state.ui.managerCollapse = {};
      if (!state.ui.hallEditingId) state.ui.hallEditingId = '';
      if (!Array.isArray(state.ui.hallDraftPhotos)) state.ui.hallDraftPhotos = [];
      if (!Array.isArray(state.npsInsights)) state.npsInsights = [];
      if (typeof state.npsDataText !== 'string') state.npsDataText = '';
      if (!state.managerStepNotes) state.managerStepNotes = {};
      if (!state.initialReviewTemplates || !Object.keys(state.initialReviewTemplates).length) state.initialReviewTemplates = defaultInitialReviewTemplates();
      if (!state.selectedInitialReviewTemplate || !state.initialReviewTemplates[state.selectedInitialReviewTemplate]) state.selectedInitialReviewTemplate = Object.keys(state.initialReviewTemplates)[0];
      if (!Array.isArray(state.hallOfFame)) state.hallOfFame = [];
      state.hallOfFame = state.hallOfFame.map(normalizeHallEntry);
      hydrateClaims();
      if (!state.npsInsights.length) state.npsInsights = analyzeNpsDriverText(state.npsDataText);
      applyTheme(localStorage.getItem(THEME_KEY) || 'light');
      render();
      bindEvents();

      function makeMockClaim(data){
        const steps = buildSteps(data.lossType || 'water');
        const claim = {
          id: cryptoRandomId(),
          insuredName: data.insuredName || '',
          claimNumber: data.claimNumber || '',
          policyNumber: data.policyNumber || '',
          policyType: data.policyType || '',
          lossType: data.lossType || 'water',
          status: data.status || 'Open',
          lossDate: data.lossDate || '',
          notificationDate: data.notificationDate || data.assignmentDate || '',
          assignmentDate: data.assignmentDate || '',
          contactDate: data.contactDate || '',
          inspectionDate: data.inspectionDate || '',
          paymentDate: data.paymentDate || '',
          phone: data.phone || '',
          email: data.email || '',
          address: data.address || '',
          limits: data.limits || { covA:'', covB:'', covC:'', covD:'' },
          description: data.description || '',
          concerns: data.concerns || '',
          nextAction: data.nextAction || '',
          pendingItems: data.pendingItems || '',
          pinnedNote: data.pinnedNote || '',
          actionItems: normalizeActionItems(Array.isArray(data.actionItems) ? data.actionItems : (data.pendingItems ? String(data.pendingItems).split(/\n+/).filter(Boolean) : [])),
          pinnedNotes: normalizeNoteList(Array.isArray(data.pinnedNotes) ? data.pinnedNotes : (data.pinnedNote ? [String(data.pinnedNote)] : [])),
          starred: Boolean(data.starred),
          featured: Boolean(data.featured),
          featuredTag: data.featuredTag || 'Documentation',
          featuredReason: data.featuredReason || '',
          steps,
          history: [],
          noteOutput: '',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };
        const completedSet = new Set(data.completed || []);
        claim.steps.forEach(step => {
          step.notes = data.stepNotes?.[step.id] || '';
          step.items.forEach(item => item.checked = completedSet.has(item.id));
        });
        claim.history = [
          { ts: claim.createdAt, source: 'system', text: 'Claim file initialized.' },
          { ts: claim.updatedAt, source: 'system', text: 'Mock claim seeded for workflow testing.' }
        ];
        return claim;
      }

      function buildSteps(lossType){
        return BASE_STEPS.map(step => ({
          id: step.id,
          label: step.label,
          description: step.description,
          notes: '',
          items: step.items.map(item => ({ id: item.id, label: item.label, checked: false }))
        }));
      }

      function hydrateClaims(){
        state.claims.forEach(claim => {
          if (!claim.steps || !Array.isArray(claim.steps)) claim.steps = buildSteps(claim.lossType || 'water');
          claim.steps.forEach(step => {
            if (typeof step.notes !== 'string') step.notes = '';
          });
          if (!claim.history) claim.history = [];
          if (!claim.limits) claim.limits = { covA:'', covB:'', covC:'', covD:'' };
          if (typeof claim.pendingItems !== 'string') claim.pendingItems = '';
          if (typeof claim.pinnedNote !== 'string') claim.pinnedNote = '';
          if (!Array.isArray(claim.actionItems)) claim.actionItems = claim.pendingItems ? String(claim.pendingItems).split(/\n+/).filter(Boolean) : [];
          if (!Array.isArray(claim.pinnedNotes)) claim.pinnedNotes = claim.pinnedNote ? [String(claim.pinnedNote)] : [];
          claim.actionItems = normalizeActionItems(claim.actionItems);
          claim.pinnedNotes = normalizeNoteList(claim.pinnedNotes);
          if (typeof claim.paymentDate !== 'string') claim.paymentDate = '';
          if (typeof claim.notificationDate !== 'string') claim.notificationDate = claim.assignmentDate || '';
          claim.metrics = computeMetrics(claim);
          if (!claim.noteOutput) claim.noteOutput = buildFileNote(claim);
        });
      }

      function bindEvents(){
        document.getElementById('themeToggle').addEventListener('click', () => {
          const next = document.body.classList.contains('dark') ? 'light' : 'dark';
          applyTheme(next);
        });
        document.getElementById('quickNewClaimBtn').addEventListener('click', () => setActiveTab('intake'));
        document.getElementById('claimAddBtn').addEventListener('click', createBlankClaim);
        document.getElementById('claimDeleteBtn').addEventListener('click', deleteActiveClaim);
        document.getElementById('autofillIntakeBtn').addEventListener('click', autofillIntakeDemo);
        document.getElementById('createClaimBtn').addEventListener('click', createClaimFromIntake);
        document.getElementById('previewQuickRefBtn').addEventListener('click', previewQuickRef);
        document.getElementById('printQuickRefBtn').addEventListener('click', printQuickRef);
        document.getElementById('previewInitialReviewBtn').addEventListener('click', previewInitialReviewNote);
        document.getElementById('printInitialReviewBtn').addEventListener('click', printInitialReviewNote);
        document.getElementById('copyInitialReviewBtn').addEventListener('click', copyInitialReviewNote);
        document.getElementById('initialReviewTemplateSelect').addEventListener('change', handleTemplateSelectionChange);
        document.getElementById('newInitialTemplateBtn').addEventListener('click', createInitialReviewTemplate);
        document.getElementById('saveInitialTemplateBtn').addEventListener('click', saveInitialReviewTemplate);
        document.getElementById('initialReviewTemplateEditor').addEventListener('input', () => { const el = document.getElementById('initialReviewTemplateName'); if (el && !el.value.trim()) el.value = 'Custom Template'; });
        document.getElementById('saveThresholdsBtn').addEventListener('click', saveThresholds);
        document.getElementById('saveFeaturedClaimBtn').addEventListener('click', saveFeaturedClaim);
        document.getElementById('customLossTypeFilter').addEventListener('change', () => { renderCustomizationFilters(); renderCustomizationList(); renderCustomizationEditor(); });
        document.getElementById('customStepFilter').addEventListener('change', () => { renderCustomizationList(); renderCustomizationEditor(); });
        document.getElementById('customSearch').addEventListener('input', () => { renderCustomizationList(); });
        document.getElementById('featuredClaimSelect').addEventListener('change', populateFeaturedClaimEditor);
        document.getElementById('globalSearch').addEventListener('input', renderClaimList);
        document.getElementById('claimSortSelect').addEventListener('change', (e) => { state.ui.claimSort = e.target.value; saveState(); renderClaimList(); });
        document.getElementById('claimStatusFilter').addEventListener('change', (e) => { state.ui.claimStatusFilter = e.target.value; saveState(); renderClaimList(); });
        document.getElementById('addFutureMetricBtn').addEventListener('click', addFutureMetric);
        document.getElementById('saveFutureMetricsBtn').addEventListener('click', saveFutureMetrics);
        document.getElementById('analyzeNpsDataBtn').addEventListener('click', analyzeAndRenderNpsData);
        document.getElementById('saveNpsDataBtn').addEventListener('click', saveNpsData);
        document.getElementById('saveManagerStepNoteBtn').addEventListener('click', saveManagerStepNote);
        document.getElementById('saveHallEntryBtn').addEventListener('click', saveHallEntry);
        document.getElementById('scrubHallNoteBtn').addEventListener('click', scrubHallDraft);
        document.getElementById('resetHallEntryBtn').addEventListener('click', resetHallComposer);
        ['hallTitleInput','hallAuthorInput','hallTagInput','hallReasonInput','hallCaptionInput','hallNoteInput'].forEach(id => document.getElementById(id).addEventListener('input', renderHallPreview));
        document.getElementById('hallLossTypeInput').addEventListener('change', renderHallPreview);
        document.getElementById('hallClaimLinkInput').addEventListener('change', renderHallPreview);
        setupNpsDropzone();
        setupHallDropzone();
        setupHallPhotoDropzone();
      }

      function render(){
        hydrateClaims();
        renderTabs();
        renderMainPage();
        renderHallOfFame();
        renderIntakePage();
        renderClaimList();
        renderClaimWorkspace();
        renderCustomizationFilters();
        renderCustomizationList();
        renderCustomizationEditor();
        renderManagerControls();
        renderPages();
        setupManagerCollapsibles();
        applyToolCardShell();
        saveState();
      }

      function renderTabs(){
        const tabsEl = document.getElementById('tabs');
        tabsEl.innerHTML = TABS.map(tab => `<button class="tab-btn ${state.activeTab === tab.id ? 'active' : ''}" data-tab="${tab.id}">${tab.label}</button>`).join('');
        tabsEl.querySelectorAll('[data-tab]').forEach(btn => btn.addEventListener('click', () => setActiveTab(btn.dataset.tab)));
      }

      function renderPages(){
        document.querySelectorAll('.page').forEach(page => page.classList.toggle('active', page.dataset.page === state.activeTab));
      }

      function setActiveTab(tabId){ state.activeTab = tabId; render(); }

      function renderMainPage(){
        const claims = state.claims;
        const total = claims.length;
        const openCount = claims.filter(c => c.status !== 'Closed').length;
        const starred = claims.filter(c => c.starred).length;
        const avgProgress = total ? Math.round(claims.reduce((sum,c) => sum + c.metrics.progress, 0) / total) : 0;

        document.getElementById('mainKpis').innerHTML = [
          ['Open Claims', openCount, 'Claims still in active handling'],
          ['Average Progress', avgProgress + '%', 'Based on checklist completion'],
          ['Starred Claims', starred, 'Quick-return claim list'],
          ['Featured Claims', claims.filter(c => c.featured).length, 'Strong example files']
        ].map(([label,val,foot]) => `<div class="kpi"><div class="label">${label}</div><div class="value">${val}</div><div class="foot">${foot}</div></div>`).join('');

        const overdueClaims = getOverdueClaims();
        const avgCycle = total ? Math.round(claims.reduce((sum,c) => sum + (c.metrics.projectedCycleDays || 0), 0) / total) : 0;
        const avgNps = total ? Math.round(claims.reduce((sum,c) => sum + (c.metrics.npsScore || 0), 0) / total) : 0;
        document.getElementById('inTroubleClaims').innerHTML = renderInTroubleClaims(getTroubledClaims());
        document.getElementById('managerSnapshot').innerHTML = `
          <div class="grid g2">
            <div class="alert ${overdueClaims.length ? 'bad' : 'ok'}"><strong>${overdueClaims.length}</strong> claim(s) overdue for first contact based on manager controls.</div>
            <div class="alert"><strong>${claims.filter(c => c.metrics.qualityScore < state.thresholds.quality.yellow).length}</strong> claim(s) below the quality watch range.</div>
            <div class="alert"><strong>${avgCycle || '—'}</strong> day average projected cycle time across active claims.</div>
            <div class="alert"><strong>${avgNps || '—'}%</strong> average NPS action score from communication-focused handling steps.</div>
          </div>`;

        document.getElementById('starredClaims').innerHTML = renderClaimCards(claims.filter(c => c.starred), 'No starred claims yet.');
        document.getElementById('featuredClaims').innerHTML = renderHallHighlights();
        document.querySelectorAll('#featuredClaims [data-open-hall-view]').forEach(card => card.addEventListener('click', () => setActiveTab('hall')));
      }

      function renderClaimCards(claims, emptyText){
        if (!claims.length) return `<div class="meta">${emptyText}</div>`;
        return claims.map(claim => `
          <div class="claim-card-compact" data-open-claim="${claim.id}">
            <div class="claim-card-topline">
              <div style="min-width:0;flex:1;">
                <h4>${escapeHtml(claim.insuredName || 'Untitled Claim')}</h4>
                <div class="mini">${escapeHtml(claim.claimNumber || 'No claim number')} • ${escapeHtml((claim.lossType || '').toUpperCase())} • ${claim.metrics.progress}% complete</div>
              </div>
              ${claim.starred ? '<span class="pill">★</span>' : ''}
            </div>
            <div class="progress" style="margin:10px 0 8px;"><span style="width:${claim.metrics.progress}%;${claim.metrics.progress >= 100 ? `background:linear-gradient(90deg,${state.thresholds.palette.green},color-mix(in srgb, ${state.thresholds.palette.green} 70%, white));` : ``}"></span></div>
            <div class="claim-quickrefs">
              <div class="mini-chip"><strong>Quick view</strong>${escapeHtml(shortText(claim.description || claim.concerns || 'No quick summary entered.', 92))}</div>
              <div class="mini-chip"><strong>Next step</strong>${escapeHtml(shortText(noteItemText((claim.actionItems && claim.actionItems[0])) || claim.nextAction || claim.metrics.nextActionLabel || 'No action item pinned.', 92))}</div>
              <div class="mini-chip"><strong>Pinned note</strong>${escapeHtml(shortText(noteItemText((claim.pinnedNotes && claim.pinnedNotes[0])) || 'No pinned notes yet.', 72))}${claim.pinnedNotes && claim.pinnedNotes[0] ? `<div class="helper" style="margin-top:4px;">${escapeHtml(noteItemDate(claim.pinnedNotes[0]))}</div>` : ''}</div>
              <div class="mini-chip"><strong>Action plan</strong>${escapeHtml(shortText(noteItemText((claim.actionItems && claim.actionItems[0])) || 'No action items yet.', 72))}${claim.actionItems && claim.actionItems[0] && !claim.actionItems[0].completed && claim.actionItems[0].dueDate ? `<div class="helper" style="margin-top:4px;color:${actionStatusMeta(claim.actionItems[0]).status === 'ok' ? state.thresholds.palette.green : actionStatusMeta(claim.actionItems[0]).status === 'warn' ? state.thresholds.palette.yellow : state.thresholds.palette.red};">${escapeHtml(actionStatusMeta(claim.actionItems[0]).label)}</div>` : ''}</div>
            </div>
          </div>`).join('');
      }

      function renderFeaturedCards(claims, emptyText){
        if (!claims.length) return `<div class="meta">${emptyText}</div>`;
        return claims.map(claim => `
          <div class="claim-item" data-open-claim="${claim.id}">
            <h4>${escapeHtml(claim.insuredName)}</h4>
            <div class="mini">${escapeHtml(claim.featuredTag || 'Featured')} • ${escapeHtml(claim.claimNumber)}</div>
            <div class="helper" style="margin-top:8px;">${escapeHtml(claim.featuredReason || 'Strong handling example.')}</div>
          </div>`).join('');
      }

      function normalizeHallEntry(entry){
        const safe = typeof entry === 'object' && entry ? entry : {};
        return {
          id: safe.id || cryptoRandomId(),
          title: String(safe.title || 'Hall Example').trim(),
          author: String(safe.author || 'Claims Leadership').trim(),
          claimId: String(safe.claimId || '').trim(),
          tag: String(safe.tag || 'Recognition').trim(),
          lossType: String(safe.lossType || 'water').trim().toLowerCase(),
          reason: String(safe.reason || '').trim(),
          caption: String(safe.caption || safe.reason || '').trim(),
          note: String(safe.note || '').trim(),
          photos: Array.isArray(safe.photos) ? safe.photos.filter(photo => typeof photo === 'string' && /^data:image\//.test(photo)).slice(0, 4) : [],
          createdAt: safe.createdAt || new Date().toISOString(),
          updatedAt: safe.updatedAt || safe.createdAt || new Date().toISOString()
        };
      }

      function renderHallHighlights(){
        const entries = (state.hallOfFame || []).slice().sort((a,b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt)).slice(0, 2);
        if (!entries.length) return `<div class="meta">No Hall posts yet. Open the Hall of Fame tab to view recognition examples.</div>`;
        return `<div class="hall-mini-list">${entries.map(entry => `<div class="hall-mini-card" data-open-hall-view="true"><h4>${escapeHtml(entry.title)}</h4><div class="mini">${escapeHtml(entry.author)} • ${escapeHtml(formatDate(entry.updatedAt || entry.createdAt))}</div><div class="helper" style="margin-top:8px;">${escapeHtml(shortText(entry.caption || entry.reason || entry.note, 120))}</div></div>`).join('')}</div>`;
      }

      function renderHallPost(entry, options = {}){
        const linkedClaim = entry.claimId ? state.claims.find(claim => claim.id === entry.claimId) : null;
        const initials = (entry.author || 'CL').split(/\s+/).map(part => part[0]).join('').slice(0,2).toUpperCase() || 'CL';
        return `<article class="hall-post">
          <div class="hall-post-header">
            <div class="hall-post-meta">
              <div class="hall-avatar">${escapeHtml(initials)}</div>
              <div>
                <div class="hall-post-author">${escapeHtml(entry.author)}</div>
                <div class="hall-post-time">${escapeHtml(formatDate(entry.updatedAt || entry.createdAt))} • ${escapeHtml(titleCase(entry.lossType))}</div>
              </div>
            </div>
            <span class="pill">${escapeHtml(entry.tag)}</span>
          </div>
          <h3 class="hall-post-title">${escapeHtml(entry.title)}</h3>
          <div class="hall-post-caption">${escapeHtml(entry.caption || entry.reason || '')}</div>
          <div class="hall-card-tags">
            <span class="note-tag">${escapeHtml(entry.reason || 'Recognition post')}</span>
            ${linkedClaim ? `<span class="note-tag">${escapeHtml(linkedClaim.insuredName || linkedClaim.claimNumber || 'Linked claim')}</span>` : ''}
          </div>
          ${entry.photos.length ? `<div class="hall-post-photo-grid ${entry.photos.length === 1 ? 'single' : ''}">${entry.photos.map(src => `<div class="hall-post-photo"><img src="${src}" alt="${escapeHtml(entry.title)} photo" /></div>`).join('')}</div>` : ''}
          <div class="hall-card-note">${escapeHtml(entry.note || '')}</div>
          ${options.managerActions ? `<div class="hall-card-actions"><button class="btn btn-soft" type="button" data-edit-hall="${entry.id}">Edit</button><button class="btn btn-danger" type="button" data-delete-hall="${entry.id}">Delete</button></div>` : ''}
        </article>`;
      }

      function bindHallManagerActions(scope){
        scope.querySelectorAll('[data-edit-hall]').forEach(btn => btn.addEventListener('click', () => loadHallEntryIntoComposer(btn.dataset.editHall)));
        scope.querySelectorAll('[data-delete-hall]').forEach(btn => btn.addEventListener('click', () => deleteHallEntry(btn.dataset.deleteHall)));
      }

      function renderHallOfFame(){
        const el = document.getElementById('hallOfFameList');
        if (!el) return;
        const entries = (state.hallOfFame || []).slice().sort((a,b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt));
        el.innerHTML = `<div class="hall-feed-intro"><div class="feed-kicker">Recognition Feed</div><strong>Strong handling examples the team can scan in seconds</strong><div class="helper" style="margin-top:8px;">This page is view-only. Managers publish and edit Hall posts from Manager Controls.</div></div>${entries.length ? `<div class="hall-feed">${entries.map(entry => renderHallPost(entry)).join('')}</div>` : `<div class="hall-empty">No Hall posts are saved yet. Managers can publish the first post from Manager Controls.</div>`}`;
      }

      function renderHallManagerList(){
        const el = document.getElementById('hallManagerList');
        if (!el) return;
        const entries = (state.hallOfFame || []).slice().sort((a,b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt));
        if (!entries.length){
          el.innerHTML = `<div class="meta">No saved Hall posts yet.</div>`;
          return;
        }
        el.innerHTML = `<div class="hall-feed">${entries.map(entry => renderHallPost(entry, { managerActions: true })).join('')}</div>`;
        bindHallManagerActions(el);
      }

      function getHallDraftPhotos(){ return Array.isArray(state.ui.hallDraftPhotos) ? state.ui.hallDraftPhotos : []; }

      function renderHallPhotoTray(){
        const el = document.getElementById('hallPhotoTray');
        if (!el) return;
        const photos = getHallDraftPhotos();
        if (!photos.length){
          el.innerHTML = `<div class="hall-photo-empty" style="grid-column:1/-1;">No photos attached.</div>`;
          return;
        }
        el.innerHTML = photos.map((src, idx) => `<div class="hall-photo-thumb"><img src="${src}" alt="Hall photo ${idx + 1}" /><button class="btn btn-danger" type="button" data-remove-hall-photo="${idx}">×</button></div>`).join('');
        el.querySelectorAll('[data-remove-hall-photo]').forEach(btn => btn.addEventListener('click', () => {
          state.ui.hallDraftPhotos.splice(Number(btn.dataset.removeHallPhoto), 1);
          renderHallPhotoTray();
          renderHallPreview();
          saveState();
        }));
      }

      function renderHallPreview(){
        const el = document.getElementById('hallPreviewPanel');
        const status = document.getElementById('hallComposerStatus');
        if (!el || !status) return;
        const editing = (state.hallOfFame || []).find(entry => entry.id === state.ui.hallEditingId);
        status.textContent = editing ? `Editing "${editing.title}". Save to update this Hall post.` : 'Create a recognition post here. The Hall tab itself is display-only.';
        renderHallPhotoTray();
        const previewEntry = normalizeHallEntry({
          id: state.ui.hallEditingId || cryptoRandomId(),
          title: document.getElementById('hallTitleInput')?.value.trim() || 'Hall Example',
          author: document.getElementById('hallAuthorInput')?.value.trim() || 'Claims Leadership',
          claimId: document.getElementById('hallClaimLinkInput')?.value || '',
          tag: document.getElementById('hallTagInput')?.value.trim() || 'Recognition',
          lossType: document.getElementById('hallLossTypeInput')?.value || 'water',
          reason: document.getElementById('hallReasonInput')?.value.trim() || 'Add a short reason this file belongs in the Hall of Fame.',
          caption: document.getElementById('hallCaptionInput')?.value.trim() || 'Share the coaching takeaway from this example.',
          note: redactSensitiveInfo(document.getElementById('hallNoteInput')?.value || 'Paste the scrubbed file note or handling example here.'),
          photos: getHallDraftPhotos()
        });
        el.innerHTML = renderHallPost(previewEntry);
      }

      function resetHallComposer(){
        state.ui.hallEditingId = '';
        state.ui.hallDraftPhotos = [];
        ['hallTitleInput','hallAuthorInput','hallTagInput','hallReasonInput','hallCaptionInput','hallNoteInput'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
        const loss = document.getElementById('hallLossTypeInput');
        const claim = document.getElementById('hallClaimLinkInput');
        if (loss && loss.options.length) loss.value = LOSS_TYPES[0];
        if (claim) claim.value = '';
        renderHallPreview();
      }

      function loadHallEntryIntoComposer(entryId){
        const entry = (state.hallOfFame || []).find(item => item.id === entryId);
        if (!entry) return;
        state.ui.hallEditingId = entry.id;
        state.ui.hallDraftPhotos = [...(entry.photos || [])];
        document.getElementById('hallTitleInput').value = entry.title || '';
        document.getElementById('hallAuthorInput').value = entry.author || '';
        document.getElementById('hallTagInput').value = entry.tag || '';
        document.getElementById('hallLossTypeInput').value = entry.lossType || LOSS_TYPES[0];
        document.getElementById('hallClaimLinkInput').value = entry.claimId || '';
        document.getElementById('hallReasonInput').value = entry.reason || '';
        document.getElementById('hallCaptionInput').value = entry.caption || '';
        document.getElementById('hallNoteInput').value = entry.note || '';
        setActiveTab('manager');
        renderHallPreview();
        saveState();
      }

      function deleteHallEntry(entryId){
        if (!confirm('Delete this Hall post?')) return;
        state.hallOfFame = state.hallOfFame.filter(entry => entry.id !== entryId);
        if (state.ui.hallEditingId === entryId) resetHallComposer();
        renderHallManagerList();
        renderHallOfFame();
        renderMainPage();
        saveState();
      }

      function scrubHallDraft(){
        const input = document.getElementById('hallNoteInput');
        if (!input) return;
        input.value = redactSensitiveInfo(input.value);
        renderHallPreview();
      }

      function setupHallDropzone(){
        const zone = document.getElementById('hallDropzone');
        const input = document.getElementById('hallFileInput');
        if (!zone || !input) return;
        zone.onclick = () => input.click();
        input.onchange = () => { if (input.files?.[0]) handleHallFile(input.files[0]); };
        ['dragenter','dragover'].forEach(evt => zone.addEventListener(evt, e => { e.preventDefault(); zone.classList.add('drag'); }));
        ['dragleave','drop'].forEach(evt => zone.addEventListener(evt, e => { e.preventDefault(); zone.classList.remove('drag'); }));
        zone.ondrop = e => { const file = e.dataTransfer?.files?.[0]; if (file) handleHallFile(file); };
      }

      function handleHallFile(file){
        const reader = new FileReader();
        reader.onload = () => {
          document.getElementById('hallNoteInput').value = redactSensitiveInfo(reader.result || '');
          if (!document.getElementById('hallTitleInput').value.trim()) document.getElementById('hallTitleInput').value = file.name.replace(/\.[^.]+$/, '');
          renderHallPreview();
        };
        reader.readAsText(file);
      }

      function setupHallPhotoDropzone(){
        const zone = document.getElementById('hallPhotoDropzone');
        const input = document.getElementById('hallPhotoInput');
        if (!zone || !input) return;
        zone.onclick = () => input.click();
        input.onchange = () => handleHallPhotos(Array.from(input.files || []));
        ['dragenter','dragover'].forEach(evt => zone.addEventListener(evt, e => { e.preventDefault(); zone.classList.add('drag'); }));
        ['dragleave','drop'].forEach(evt => zone.addEventListener(evt, e => { e.preventDefault(); zone.classList.remove('drag'); }));
        zone.ondrop = e => handleHallPhotos(Array.from(e.dataTransfer?.files || []));
      }

      function handleHallPhotos(files){
        const selected = files.filter(file => file.type.startsWith('image/')).slice(0, Math.max(4 - getHallDraftPhotos().length, 0));
        selected.forEach(file => {
          const reader = new FileReader();
          reader.onload = () => {
            state.ui.hallDraftPhotos.push(String(reader.result || ''));
            renderHallPhotoTray();
            renderHallPreview();
            saveState();
          };
          reader.readAsDataURL(file);
        });
      }

      function saveHallEntry(){
        const title = document.getElementById('hallTitleInput')?.value.trim();
        const note = redactSensitiveInfo(document.getElementById('hallNoteInput')?.value.trim());
        if (!title || !note){ alert('Add a Hall title and note before saving.'); return; }
        const entry = normalizeHallEntry({
          id: state.ui.hallEditingId || cryptoRandomId(),
          title,
          author: document.getElementById('hallAuthorInput')?.value.trim() || 'Claims Leadership',
          claimId: document.getElementById('hallClaimLinkInput')?.value || '',
          tag: document.getElementById('hallTagInput')?.value.trim() || 'Recognition',
          lossType: document.getElementById('hallLossTypeInput')?.value || 'water',
          reason: document.getElementById('hallReasonInput')?.value.trim(),
          caption: document.getElementById('hallCaptionInput')?.value.trim(),
          note,
          photos: getHallDraftPhotos(),
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        });
        const idx = state.hallOfFame.findIndex(item => item.id === entry.id);
        if (idx >= 0){
          entry.createdAt = state.hallOfFame[idx].createdAt || entry.createdAt;
          state.hallOfFame.splice(idx, 1, entry);
        } else {
          state.hallOfFame.unshift(entry);
        }
        state.ui.hallEditingId = entry.id;
        renderHallPreview();
        renderHallManagerList();
        renderHallOfFame();
        renderMainPage();
        saveState();
      }

      function renderIntakePage(){
        const lossSelect = document.getElementById('intakeLossType');
        if (!lossSelect.options.length) lossSelect.innerHTML = LOSS_TYPES.map(t => `<option value="${t}">${titleCase(t)}</option>`).join('');
        renderInitialReviewTemplateControls();
        bindOpenClaimCards();
      }

      function getClaimAgeDays(claim){
        const start = claim.notificationDate || claim.assignmentDate || claim.createdAt || todayISO();
        return Math.max(daysBetween(start, todayISO()), 0);
      }

      function getNextDueDays(claim){
        const items = normalizeActionItems(claim.actionItems || []).filter(item => !item.completed && item.dueDate);
        if (!items.length) return Number.POSITIVE_INFINITY;
        return Math.min(...items.map(item => daysUntil(item.dueDate)).filter(v => v !== null));
      }

      function getNextDueLabel(claim){
        const items = normalizeActionItems(claim.actionItems || []).filter(item => !item.completed);
        if (!items.length) return 'No open action items';
        const withDue = items.filter(item => item.dueDate).sort((a,b) => (daysUntil(a.dueDate) ?? 9999) - (daysUntil(b.dueDate) ?? 9999));
        const top = withDue[0] || items[0];
        if (!top.dueDate) return 'Action item has no due date';
        return actionStatusMeta(top).label;
      }

      function compareClaims(a,b,sortValue){
        const recentA = new Date(a.updatedAt || a.createdAt || 0).getTime();
        const recentB = new Date(b.updatedAt || b.createdAt || 0).getTime();
        if (sortValue === 'age') return getClaimAgeDays(b) - getClaimAgeDays(a) || recentB - recentA;
        if (sortValue === 'due') return getNextDueDays(a) - getNextDueDays(b) || recentB - recentA;
        if (sortValue === 'starred') return Number(Boolean(b.starred)) - Number(Boolean(a.starred)) || getNextDueDays(a) - getNextDueDays(b) || recentB - recentA;
        if (sortValue === 'notification') return new Date(a.notificationDate || a.assignmentDate || a.createdAt || 0).getTime() - new Date(b.notificationDate || b.assignmentDate || b.createdAt || 0).getTime() || recentB - recentA;
        return recentB - recentA;
      }


      function progressTone(progress){
        if (progress >= 100) return { color: state.thresholds.palette.green, label: 'Complete' };
        if (progress >= 70) return { color: state.thresholds.palette.green, label: 'Strong' };
        if (progress >= 35) return { color: state.thresholds.palette.yellow, label: 'In Progress' };
        return { color: state.thresholds.palette.red, label: 'Needs Work' };
      }

      function troubleReasonMeta(claim){
        const reasons = [];
        const pushReason = (status, text) => reasons.push({ status, text });
        if (!claim.contactDate) pushReason('bad', 'First contact is not documented yet.');
        else if (claim.metrics.contactDays !== null && claim.metrics.contactDays >= state.thresholds.contact.yellow) pushReason('bad', `Contact timing is at ${claim.metrics.contactDays} day(s).`);
        else if (claim.metrics.contactDays !== null && claim.metrics.contactDays >= state.thresholds.contact.green) pushReason('warn', `Contact timing is drifting toward the watch range.`);
        if (!claim.paymentDate) pushReason('warn', 'First payment is still outstanding.');
        else if (claim.metrics.paymentDays !== null && claim.metrics.paymentDays >= state.thresholds.payment.yellow) pushReason('bad', `First payment timing is at ${claim.metrics.paymentDays} day(s).`);
        else if (claim.metrics.paymentDays !== null && claim.metrics.paymentDays >= state.thresholds.payment.green) pushReason('warn', 'Payment timing is close to the manager threshold.');
        if (claim.metrics.projectedCycleDays > state.thresholds.cycle.yellow) pushReason('bad', `Projected cycle is ${claim.metrics.projectedCycleDays} day(s).`);
        else if (claim.metrics.projectedCycleDays > state.thresholds.cycle.green) pushReason('warn', 'Projected cycle is nearing the watch range.');
        if (claim.metrics.qualityScore < state.thresholds.quality.yellow) pushReason('bad', 'Checklist quality is below the watch range.');
        else if (claim.metrics.qualityScore < state.thresholds.quality.green) pushReason('warn', 'Checklist quality can still be tightened.');
        const dueDays = getNextDueDays(claim);
        if (Number.isFinite(dueDays) && dueDays < 0) pushReason('bad', `${Math.abs(dueDays)} day(s) overdue on the next action item.`);
        else if (Number.isFinite(dueDays) && dueDays <= 1) pushReason('warn', 'An action item is due soon.');
        return reasons;
      }

      function getTroubledClaims(){
        return state.claims.map(claim => {
          const reasons = troubleReasonMeta(claim);
          const severity = reasons.reduce((sum, r) => sum + (r.status === 'bad' ? 2 : 1), 0);
          return { claim, reasons, severity };
        }).filter(entry => entry.reasons.length).sort((a,b) => b.severity - a.severity || compareClaims(a.claim, b.claim, 'due')).slice(0, 6);
      }

      function renderInTroubleClaims(entries){
        if (!entries.length) return `<div class="alert ok">No active claim is currently trending toward a metric miss.</div>`;
        return `<div class="trouble-grid">${entries.map(({claim,reasons,severity}) => {
          const tone = severity >= 5 ? 'bad' : severity >= 3 ? 'warn' : 'ok';
          const priority = tone === 'bad' ? 'High priority' : tone === 'warn' ? 'Watch closely' : 'Monitor';
          return `<div class="trouble-card ${tone}" data-open-claim="${claim.id}">
            <div class="row" style="align-items:flex-start;gap:10px;">
              <div style="min-width:0;flex:1;">
                <h4 style="margin:0 0 4px;">${escapeHtml(claim.insuredName || 'Untitled Claim')}</h4>
                <div class="mini">${escapeHtml(claim.claimNumber || 'No claim number')} • ${escapeHtml(titleCase(claim.lossType || 'property'))} • ${claim.metrics.progress}% complete</div>
              </div>
              <span class="priority">${priority}</span>
            </div>
            <div class="progress" style="margin:10px 0 8px;"><span style="width:${claim.metrics.progress}%;background:linear-gradient(90deg,${progressTone(claim.metrics.progress).color},color-mix(in srgb, ${progressTone(claim.metrics.progress).color} 64%, white));"></span></div>
            <div class="trouble-reasons">${reasons.slice(0,3).map(r => `<div class="mini-chip" style="border-color:${r.status === 'bad' ? state.thresholds.palette.red : state.thresholds.palette.yellow};">${escapeHtml(r.text)}</div>`).join('')}</div>
          </div>`;
        }).join('')}</div>`;
      }

      function deleteActiveClaim(){
        const claim = getActiveClaim();
        if (!claim) return alert('No claim selected.');
        if (!confirm(`Delete ${claim.insuredName || 'this claim'}? This cannot be undone in this browser workspace.`)) return;
        if (!confirm('Please confirm again: permanently delete this claim from the current workspace?')) return;
        const idx = state.claims.findIndex(c => c.id === claim.id);
        if (idx === -1) return;
        state.claims.splice(idx, 1);
        state.activeClaimId = state.claims[0]?.id || '';
        render();
      }

      function autofillIntakeDemo(){
        const demo = {
          insured: 'Jordan Avery',
          claimNumber: 'CLM-240118',
          policyNumber: 'HO3-778541',
          lossType: 'water',
          policyType: 'HO-3 Homeowners',
          status: 'Open',
          lossDate: todayISO(),
          notificationDate: todayISO(),
          assignmentDate: todayISO(),
          contactDate: todayISO(),
          inspectionDate: '',
          paymentDate: '',
          phone: '(704) 555-0148',
          email: 'javery@example.com',
          address: '2410 Ridgeline Dr, Charlotte, NC',
          limitA: '$325,000',
          limitB: '$32,500',
          limitC: '$162,500',
          limitD: '$65,000',
          description: 'Kitchen supply line leak with hardwood impact in kitchen, hall, and adjacent breakfast area.',
          concerns: 'Insured is worried about drying timeline, cabinet match, and whether ALE may apply if demolition expands.',
          nextAction: 'Confirm mitigation ETA, schedule inspection, and send document request list.'
        };
        const map = {
          intakeInsured: demo.insured,
          intakeClaimNumber: demo.claimNumber,
          intakePolicyNumber: demo.policyNumber,
          intakeLossType: demo.lossType,
          intakePolicyType: demo.policyType,
          intakeStatus: demo.status,
          intakeLossDate: demo.lossDate,
          intakeNotificationDate: demo.notificationDate,
          intakeAssignmentDate: demo.assignmentDate,
          intakeContactDate: demo.contactDate,
          intakeInspectionDate: demo.inspectionDate,
          intakePaymentDate: demo.paymentDate,
          intakePhone: demo.phone,
          intakeEmail: demo.email,
          intakeAddress: demo.address,
          limitA: demo.limitA,
          limitB: demo.limitB,
          limitC: demo.limitC,
          limitD: demo.limitD,
          intakeDescription: demo.description,
          intakeConcerns: demo.concerns,
          intakeNextAction: demo.nextAction
        };
        Object.entries(map).forEach(([id, value]) => {
          const el = document.getElementById(id);
          if (el) el.value = value;
        });
        const starEl = document.getElementById('intakeStarred');
        const featureEl = document.getElementById('intakeFeatured');
        if (starEl) starEl.checked = true;
        if (featureEl) featureEl.checked = false;
        previewQuickRef();
        previewInitialReviewNote();
      }

      function setupManagerCollapsibles(){
        const cards = document.querySelectorAll('[data-page="manager"] .card');
        cards.forEach((card, idx) => {
          const title = card.querySelector('.manager-collapse-title');
          if (!title) return;
          card.classList.add('manager-collapsible');
          let body = card.querySelector(':scope > .manager-collapse-body');
          if (!body) {
            body = document.createElement('div');
            body.className = 'manager-collapse-body';
            const children = [...card.children].filter(ch => !ch.classList.contains('card-header'));
            children.forEach(ch => body.appendChild(ch));
            card.appendChild(body);
          }
          const key = title.textContent.trim() || `manager-${idx}`;
          const collapsed = Boolean(state.ui.managerCollapse && state.ui.managerCollapse[key]);
          card.classList.toggle('collapsed', collapsed);
          if (!title.dataset.boundCollapse) {
            title.dataset.boundCollapse = '1';
            title.addEventListener('click', () => {
              const next = !card.classList.contains('collapsed');
              card.classList.toggle('collapsed', next);
              state.ui.managerCollapse[key] = next;
              saveState();
            });
          }
        });
      }

      function renderClaimList(){
        const q = document.getElementById('globalSearch').value.trim().toLowerCase();
        const sortValue = state.ui.claimSort || 'recent';
        const statusFilter = state.ui.claimStatusFilter || 'all';
        const filtered = state.claims.filter(claim => {
          if (statusFilter === 'open' && claim.status === 'Closed') return false;
          if (statusFilter === 'starred' && !claim.starred) return false;
          if (q){
            const haystack = [claim.insuredName, claim.claimNumber, claim.policyNumber, claim.lossType, claim.policyType].join(' ').toLowerCase();
            if (!haystack.includes(q)) return false;
          }
          return true;
        });
        const sorted = filtered.slice().sort((a,b) => compareClaims(a,b,sortValue));
        const el = document.getElementById('claimList');
        const sortEl = document.getElementById('claimSortSelect');
        const filterEl = document.getElementById('claimStatusFilter');
        if (sortEl) sortEl.value = sortValue;
        if (filterEl) filterEl.value = statusFilter;
        el.innerHTML = sorted.map(claim => {
          const ageDays = getClaimAgeDays(claim);
          const nextDue = getNextDueLabel(claim);
          const notify = formatDate(claim.notificationDate || claim.assignmentDate || '');
          return `
          <div class="claim-item ${claim.id === state.activeClaimId ? 'active' : ''}" data-claim-id="${claim.id}">
            <div class="row" style="align-items:flex-start;">
              <div style="min-width:0;flex:1;">
                <h4>${escapeHtml(getLastName(claim.insuredName) || claim.insuredName || 'New Claim')}</h4>
                <div class="mini">${escapeHtml(claim.claimNumber || 'No claim number')} • ${escapeHtml((claim.lossType || '').toUpperCase())} • ${escapeHtml(claim.status)}</div>
              </div>
              ${claim.starred ? '<span class="pill">★</span>' : ''}
            </div>
            ${(() => { const tone = progressTone(claim.metrics.progress); return `
            <div class="claim-progress-label" style="margin:10px 0 8px;">
              <div class="mini">${claim.metrics.progress}% • ${claim.metrics.completedItems}/${claim.metrics.totalItems} items</div>
              <span class="claim-progress-badge" style="color:${tone.color};border:1px solid color-mix(in srgb, ${tone.color} 35%, var(--line));">${tone.label}</span>
            </div>
            <div class="progress"><span style="width:${claim.metrics.progress}%;background:linear-gradient(90deg,${tone.color},color-mix(in srgb, ${tone.color} 65%, white));"></span></div>`; })()}
            <div class="mini" style="margin-top:6px;">Age ${ageDays} day(s) • ${escapeHtml(nextDue)} • Notify ${escapeHtml(notify || '—')}</div>
          </div>`;
        }).join('') || `<div class="meta">No claims match this search.</div>`;

        el.querySelectorAll('[data-claim-id]').forEach(item => item.addEventListener('click', () => {
          state.activeClaimId = item.dataset.claimId;
          state.activeTab = 'claims';
          render();
        }));
      }

      function renderClaimWorkspace(){
        const claim = getActiveClaim();
        const el = document.getElementById('claimWorkspace');
        if (!claim) {
          el.innerHTML = `<div class="card"><div class="meta">No active claim selected.</div></div>`;
          return;
        }
        claim.noteOutput = buildFileNote(claim);
        claim.metrics = computeMetrics(claim);

        el.innerHTML = `
          <div class="card">
            <div class="workspace-header">
              <div>
                <div class="row">
                  <h2 class="title" style="margin:0;">${escapeHtml(claim.insuredName || 'Untitled Claim')}</h2>
                  <span class="pill">${escapeHtml((claim.lossType || '').toUpperCase())}</span>
                  <span class="pill">${escapeHtml(claim.status)}</span>
                  ${claim.featured ? `<span class="pill">Featured • ${escapeHtml(claim.featuredTag || 'Model File')}</span>` : ''}
                </div>
                <p class="subtitle">${escapeHtml(claim.claimNumber || 'No claim number')} • ${escapeHtml(claim.policyType || 'Policy type not entered')} • ${escapeHtml(claim.policyNumber || 'No policy number')}</p>
              </div>
              <div class="workspace-actions">
                <button class="btn" id="printClaimSummaryBtn">Print Claim Summary</button>
                <button class="btn star-btn ${claim.starred ? 'active' : ''}" id="toggleStarBtn" title="Star claim" aria-label="Star claim">★</button>
                <button class="btn ${claim.featured ? 'btn-soft' : ''}" id="toggleFeatureBtn">${claim.featured ? 'Remove Feature' : 'Feature Claim'}</button>
              </div>
            </div>

            <div class="overview-top" style="margin-top:14px;">
              <div class="summary-panel">
                <div class="row" style="margin-bottom:12px;">
                  <h3 class="section-title" style="margin:0;">Claim Summary</h3>
                  <div class="spacer"></div>
                  <span class="pill">${escapeHtml(claim.metrics.nextActionLabel)}</span>
                </div>
                <div class="summary-grid">
                  ${summaryCell('Loss date', formatDate(claim.lossDate))}
                  ${summaryCell('Notification', formatDate(claim.notificationDate || claim.assignmentDate))}
                  ${summaryCell('Assignment', formatDate(claim.assignmentDate))}
                  ${summaryCell('First contact', formatDate(claim.contactDate))}
                  ${summaryCell('Inspection', formatDate(claim.inspectionDate))}
                  ${summaryCell('First payment', `${formatDate(claim.paymentDate)}${claim.paymentDate ? `<div class="helper" style="margin-top:4px;color:${getStoplightColor(claim.metrics.paymentDays ?? 999, state.thresholds.payment, true)};">${escapeHtml(claim.metrics.paymentMetricText)}</div>` : `<div class="helper" style="margin-top:4px;">No payment date recorded</div>`}`)}
                  ${summaryCell('Phone', escapeHtml(claim.phone || '—'))}
                  ${summaryCell('Email', escapeHtml(claim.email || '—'))}
                  ${summaryCell('Location', escapeHtml(claim.address || '—'))}
                  ${summaryCell('Coverage A', escapeHtml(claim.limits.covA || '—'))}
                  ${summaryCell('Coverage B', escapeHtml(claim.limits.covB || '—'))}
                  ${summaryCell('Coverage C', escapeHtml(claim.limits.covC || '—'))}
                  ${summaryCell('Coverage D', escapeHtml(claim.limits.covD || '—'))}
                </div>
                <div class="payment-quickbar">
                  <label class="field"><span class="summary-label">Notification date</span><input id="claimNotificationDate" type="date" value="${escapeHtml(claim.notificationDate || claim.assignmentDate || '')}" /></label>
                  <label class="field"><span class="summary-label">First payment date</span><input id="claimPaymentDate" type="date" value="${escapeHtml(claim.paymentDate || '')}" /></label>
                  <button class="btn pay-btn ${claim.paymentDate ? 'recorded' : 'attention'}" id="markPaymentTodayBtn" type="button">${claim.paymentDate ? 'Refresh Payment to Today' : 'Mark First Payment Today'}</button>
                  <button class="btn pay-btn ${claim.paymentDate ? 'undo' : ''}" id="clearPaymentBtn" type="button">${claim.paymentDate ? 'Undo Payment Mark' : 'Clear Payment'}</button>
                  <div class="payment-status-chip ${claim.paymentDate ? 'ok' : 'warn'}">${claim.paymentDate ? `Payment recorded • ${escapeHtml(claim.metrics.paymentMetricText)}` : 'Payment not yet recorded'}</div>
                </div>
              </div>

              <div class="metrics-panel">
                <div class="row" style="margin-bottom:12px;">
                  <h3 class="section-title" style="margin:0;">Metric Summary</h3>
                  <div class="spacer"></div>
                  <span class="pill" style="color:${getStoplightColor(claim.metrics.progress, state.thresholds.quality)};">${claim.metrics.progress}% progress</span>
                </div>
                <div class="metrics-strip">
                  ${metricTile('Contact', claim.metrics.contactDaysLabel, claim.metrics.contactMetricText, claim.metrics.contactStatus)}
                  ${metricTile('First payment', claim.metrics.paymentDaysLabel, claim.metrics.paymentMetricText, claim.metrics.paymentStatus)}
                  ${metricTile('Projected cycle', claim.metrics.projectedCycleLabel, claim.metrics.cycleMetricText, claim.metrics.cycleStatus)}
                  ${metricTile('Checklist quality', claim.metrics.qualityScore + '%', `${claim.metrics.completedItems}/${claim.metrics.totalItems} items complete`, claim.metrics.qualityStatus)}
                  ${metricTile('NPS actions', claim.metrics.npsScore + '%', claim.metrics.npsMetricText, claim.metrics.npsStatus)}
                  ${metricTile('Positive NPS likelihood', escapeHtml(claim.metrics.npsLikelihood), 'Based on current documented actions and claim notes', claim.metrics.npsStatus)}
                </div>
              </div>
            </div>

            <div class="notes-hub" style="margin-top:16px;">
              <div class="note-input-card">
                <h4 style="margin:0 0 8px;">Pinned Notes</h4>
                <div class="helper">Use this like a running note pad for quick reminders, watch-outs, or manager-facing summary points. Each pinned note is date-tagged automatically when saved.</div>
                <div class="note-input-row" style="margin-top:10px;">
                  <textarea id="pinnedOverviewNoteInput" placeholder="Type a note you want pinned below the claim overview."></textarea>
                  <button class="btn btn-primary" id="pinOverviewNoteBtn" type="button">Pin</button>
                </div>
                <div class="note-items" id="pinnedNotesList">${renderNoteItems(claim.pinnedNotes || [], 'pinned')}</div>
              </div>

              <div class="note-input-card">
                <h4 style="margin:0 0 8px;">Pending Items / Action Plan</h4>
                <div class="helper">Track next steps, who owes what, or pending documents. Choose an estimated completion date to create a quick countdown, then mark the item complete when it is done.</div>
                <div class="note-input-row stack" style="margin-top:10px;">
                  <textarea id="actionPlanInput" placeholder="Type a next step, pending item, or short action plan note."></textarea>
                  <input id="actionPlanDueDate" type="date" />
                  <button class="btn btn-primary" id="pinActionItemBtn" type="button">Pin</button>
                </div>
                <div class="note-items" id="actionItemsList">${renderNoteItems(claim.actionItems || [], 'action')}</div>
              </div>
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <div>
                <h3 class="title">Claim Steps</h3>
                <p class="subtitle">Check the handling items you completed, then add specific claim details in the Additional notes box for each step. Canned phrases are still available as fallback support when a box is checked.</p>
              </div>
            </div>
            <div class="steps-shell">
              ${claim.steps.map((step, idx) => renderStep(step, claim, idx)).join('')}
            </div>
          </div>

          <div class="grid g2">
            <div class="card">
              <div class="card-header">
                <div>
                  <h3 class="title">Generated File Note</h3>
                  <p class="subtitle">This note is meant to be easy to review, improve, and copy. Typed step notes and pinned action items are used first, with checkbox-linked canned phrasing filling in only when needed.</p>
                </div>
                <div class="row"><button class="btn" id="previewFileNotePrintBtn">Preview / Print</button><button class="btn btn-primary" id="copyFileNoteBtn">Copy File Note</button></div>
              </div>
              <div class="friendly-file-note">
                <div class="note-guidance">Suggested workflow: check completed handling items, type the specific claim facts in the step note boxes, click Refresh from Claim Data, then use Make This Better for a cleaner file-note tone before copying.</div>
                <textarea id="fileNoteOutput">${escapeHtml(claim.noteOutput)}</textarea>
                <div class="note-toolbar">
                  <button class="btn" id="refreshFileNoteBtn">Refresh from Claim Data</button>
                  <button class="btn btn-soft" id="improveFileNoteBtn">Make This Better</button>
                  <div class="spacer"></div>
                  <div class="alert ${closureStatus(claim).ready ? 'ok' : 'warn'}">${escapeHtml(closureStatus(claim).text)}</div>
                </div>
              </div>
            </div>

            <div class="card">
              <div class="card-header">
                <div>
                  <h3 class="title">Claim History</h3>
                  <p class="subtitle">A running timeline of file activity for supervisor review and quick orientation.</p>
                </div>
              </div>
              <div class="history-list">
                ${claim.history.slice().reverse().map(entry => `<div class="history-item"><div>${escapeHtml(entry.text)}</div><div class="small">${formatDateTime(entry.ts)} • ${escapeHtml(entry.source)}</div></div>`).join('')}
              </div>
            </div>
          </div>`;

        bindWorkspaceEvents(claim);
      }

      function renderStep(step, claim, index){
        const total = step.items.length;
        const complete = step.items.filter(i => i.checked).length;
        const pct = total ? Math.round((complete / total) * 100) : 0;
        const barColor = pct >= 100 ? state.thresholds.palette.green : 'color-mix(in srgb, var(--muted) 32%, var(--panel))';
        const managerNote = getManagerStepNote(claim.lossType, step.id);
        return `
          <div class="step-card-simple">
            <div class="step-topline">
              <div class="step-head-left">
                <div class="step-head-title" data-step-badge="${index + 1}">
                  <h4>${index + 1}. ${escapeHtml(step.label)}</h4>
                  <div class="helper">${escapeHtml(step.description)}</div>
                </div>
                <div class="step-progress-wrap">
                  <div class="step-progress-meta">
                    <span>${complete}/${total} checked</span>
                    <span>${pct}% complete</span>
                  </div>
                  <div class="step-progress"><span style="width:${pct}%;background:${barColor};"></span></div>
                </div>
              </div>
              <div class="pill">${complete}/${total} complete</div>
            </div>
            <div class="compact-checklist single-column">
              ${step.items.map(item => {
                const phrase = getCustomization(claim.lossType, item.id);
                return `
                  <div class="compact-check">
                    <input type="checkbox" data-item-toggle="${item.id}" ${item.checked ? 'checked' : ''} />
                    <div>
                      <label>${escapeHtml(item.label)}</label>
                      <div class="small-phrase">${escapeHtml(shortText(composeCustomizationSentence(phrase) || 'No canned phrase linked yet.', 160))}</div>
                    </div>
                    <button class="btn btn-soft" type="button" data-jump-custom="${claim.lossType}::${item.id}">Customize</button>
                  </div>`;
              }).join('')}
            </div>
            ${managerNote ? `<div class="manager-note-banner"><strong>Manager reminder</strong><div>${escapeHtml(managerNote)}</div></div>` : ''}
            <div class="notes-grid single-note">
              <div class="note-box">
                <h5>Additional notes:</h5>
                <textarea data-step-notes="${step.id}" placeholder="Write the actual conversation, observations, documents requested, coverage discussion, or handling details for this step.">${escapeHtml(step.notes || '')}</textarea>
                <div class="helper">These notes drive the file note first. The canned checkbox language remains available in the background as a fallback when no specific note was entered.</div>
              </div>
            </div>
          </div>`;
      }

      function bindWorkspaceEvents(claim){
        document.getElementById('toggleStarBtn').addEventListener('click', () => {
          claim.starred = !claim.starred; touchClaim(claim, `${claim.starred ? 'Starred' : 'Unstarred'} claim for quick return.`); render();
        });
        document.getElementById('toggleFeatureBtn').addEventListener('click', () => {
          claim.featured = !claim.featured; if (!claim.featuredReason && claim.featured) claim.featuredReason = 'Strong file handling example.'; touchClaim(claim, `${claim.featured ? 'Marked' : 'Removed'} claim as featured.`); render();
        });
        document.getElementById('printClaimSummaryBtn').addEventListener('click', () => printClaimSummary(claim));
        document.getElementById('previewFileNotePrintBtn').addEventListener('click', () => printGeneratedFileNote(claim));
        document.getElementById('copyFileNoteBtn').addEventListener('click', async () => {
          const text = document.getElementById('fileNoteOutput').value;
          await navigator.clipboard.writeText(text);
          alert('File note copied.');
        });
        document.getElementById('refreshFileNoteBtn').addEventListener('click', () => {
          claim.noteOutput = buildFileNote(claim); touchClaim(claim, 'Refreshed generated file note from claim data.'); render();
        });
        document.getElementById('improveFileNoteBtn').addEventListener('click', () => {
          const improved = improveFileNoteText(document.getElementById('fileNoteOutput').value);
          claim.noteOutput = improved; touchClaim(claim, 'Used AI-style word processor to improve file note phrasing.', false); render();
        });
        document.getElementById('fileNoteOutput').addEventListener('input', (e) => {
          claim.noteOutput = e.target.value; touchClaim(claim, 'Edited generated file note directly.', false); saveState();
        });
        document.querySelectorAll('[data-item-toggle]').forEach(input => input.addEventListener('change', () => {
          const item = findItem(claim, input.dataset.itemToggle);
          if (item){
            item.checked = input.checked;
            claim.metrics = computeMetrics(claim);
            claim.noteOutput = buildFileNote(claim);
            document.getElementById('fileNoteOutput').value = claim.noteOutput;
            touchClaim(claim, `${item.label} marked ${item.checked ? 'complete' : 'incomplete'}.`, false);
            renderClaimList(); renderMainPage(); renderClaimWorkspace(); saveState();
          }
        }));
        document.querySelectorAll('[data-step-notes]').forEach(area => area.addEventListener('input', () => {
          const step = claim.steps.find(s => s.id === area.dataset.stepNotes);
          if(step){
            step.notes = area.value;
            claim.noteOutput = buildFileNote(claim);
            document.getElementById('fileNoteOutput').value = claim.noteOutput;
            touchClaim(claim, `Updated step notes for ${step.label}.`, false);
            saveState(); renderMainPage();
          }
        }));
        document.querySelectorAll('[data-jump-custom]').forEach(btn => btn.addEventListener('click', () => {
          state.selectedCustomKey = btn.dataset.jumpCustom;
          state.activeTab = 'customization';
          render();
        }));
        document.getElementById('pinOverviewNoteBtn')?.addEventListener('click', () => {
          addListNote(claim, 'pinned');
        });
        document.getElementById('pinActionItemBtn')?.addEventListener('click', () => {
          addListNote(claim, 'action');
        });
        document.querySelectorAll('[data-delete-note]').forEach(btn => btn.addEventListener('click', () => {
          deleteListNote(claim, btn.dataset.deleteNote, Number(btn.dataset.noteIndex));
        }));
        document.querySelectorAll('[data-complete-action]').forEach(box => box.addEventListener('change', () => {
          toggleActionItemComplete(claim, Number(box.dataset.completeAction), box.checked);
        }));
        document.getElementById('claimNotificationDate')?.addEventListener('change', e => {
          claim.notificationDate = e.target.value || claim.assignmentDate || claim.lossDate || '';
          touchClaim(claim, 'Updated notification date.', false);
          renderClaimList(); renderMainPage(); renderClaimWorkspace();
        });
        document.getElementById('claimPaymentDate')?.addEventListener('change', e => {
          claim.paymentDate = e.target.value || '';
          touchClaim(claim, claim.paymentDate ? 'Updated first payment date.' : 'Cleared first payment date.', false);
          renderMainPage(); renderClaimList(); renderClaimWorkspace();
        });
        document.getElementById('markPaymentTodayBtn')?.addEventListener('click', (e) => {
          claim.paymentDate = todayISO();
          e.currentTarget.classList.remove('attention');
          e.currentTarget.classList.add('recorded','bump');
          setTimeout(() => e.currentTarget?.classList.remove('bump'), 650);
          touchClaim(claim, 'Marked first payment date as today.', false);
          renderMainPage(); renderClaimList(); renderClaimWorkspace();
        });
        document.getElementById('clearPaymentBtn')?.addEventListener('click', (e) => {
          if (!claim.paymentDate) return;
          e.currentTarget.classList.add('clearing');
          setTimeout(() => e.currentTarget?.classList.remove('clearing'), 650);
          claim.paymentDate = '';
          touchClaim(claim, 'Cleared first payment date.', false);
          renderMainPage(); renderClaimList(); renderClaimWorkspace();
        });
      }

      function renderNoteItems(items, type){
        const normalized = type === 'action' ? normalizeActionItems(items || []) : normalizeNoteList(items || []);
        if (!normalized.length) return `<div class="meta">No ${type === 'pinned' ? 'pinned notes' : 'action items'} yet.</div>`;
        return normalized.map((entry, idx) => {
          const text = noteItemText(entry);
          const created = noteItemDate(entry);
          if (type === 'action'){
            const meta = actionStatusMeta(entry);
            return `
              <div class="note-item">
                <div class="note-item-main">
                  <input class="note-check" type="checkbox" data-complete-action="${idx}" ${entry.completed ? 'checked' : ''} />
                  <div class="note-item-text">
                    ${escapeHtml(text)}
                    <div class="note-meta-line">
                      <span class="note-tag">Entered ${escapeHtml(created)}</span>
                      ${entry.dueDate ? `<span class="note-tag ${meta.status}">Due ${escapeHtml(formatDate(entry.dueDate))} • ${escapeHtml(meta.label)}</span>` : `<span class="note-tag">No target date</span>`}
                      ${entry.completed ? `<span class="note-tag ok">Completed ${escapeHtml(formatDate(entry.completedAt || todayISO()))}</span>` : ''}
                    </div>
                  </div>
                </div>
                <button class="btn note-delete" type="button" data-delete-note="${type}" data-note-index="${idx}" title="Delete">×</button>
              </div>`;
          }
          return `
            <div class="note-item">
              <div class="note-item-main">
                <div class="note-item-text">
                  <div class="note-primary-text">${escapeHtml(text)}</div>
                  <div class="note-meta-line">
                    <span class="note-tag">Entered ${escapeHtml(created)}</span>
                  </div>
                </div>
              </div>
              <button class="btn note-delete" type="button" data-delete-note="${type}" data-note-index="${idx}" title="Delete">×</button>
            </div>`;
        }).join('');
      }

      function addListNote(claim, type){
        const inputId = type === 'pinned' ? 'pinnedOverviewNoteInput' : 'actionPlanInput';
        const source = document.getElementById(inputId);
        const value = source?.value.trim();
        if (!value) return;
        const createdAt = todayISO();
        if (type === 'pinned'){
          claim.pinnedNotes = normalizeNoteList(claim.pinnedNotes || []);
          claim.pinnedNotes.unshift({ text: value, createdAt });
          source.value = '';
          touchClaim(claim, 'Pinned overview note added.', false);
        } else {
          claim.actionItems = normalizeActionItems(claim.actionItems || []);
          const dueDate = document.getElementById('actionPlanDueDate')?.value || '';
          claim.actionItems.unshift({ text: value, createdAt, dueDate, completed: false, completedAt: '' });
          claim.nextAction = noteItemText(claim.actionItems[0]) || claim.nextAction;
          source.value = '';
          const dueEl = document.getElementById('actionPlanDueDate'); if (dueEl) dueEl.value = '';
          touchClaim(claim, 'Action item added.', false);
        }
        claim.noteOutput = buildFileNote(claim);
        render();
      }

      function toggleActionItemComplete(claim, index, checked){
        claim.actionItems = normalizeActionItems(claim.actionItems || []);
        const entry = claim.actionItems[index];
        if (!entry) return;
        entry.completed = checked;
        entry.completedAt = checked ? todayISO() : '';
        touchClaim(claim, checked ? 'Action item marked complete.' : 'Action item reopened.', false);
        render();
      }

      function deleteListNote(claim, type, index){
        if (!confirm('Would you like to delete this note.')) return;
        if (type === 'pinned'){
          claim.pinnedNotes = claim.pinnedNotes || [];
          claim.pinnedNotes.splice(index, 1);
          touchClaim(claim, 'Pinned overview note deleted.', false);
        } else {
          claim.actionItems = claim.actionItems || [];
          claim.actionItems.splice(index, 1);
          claim.nextAction = claim.actionItems[0] || '';
          touchClaim(claim, 'Action item deleted.', false);
        }
        claim.noteOutput = buildFileNote(claim);
        render();
      }

      function renderCustomizationFilters(){
        const lossSelect = document.getElementById('customLossTypeFilter');
        if (!lossSelect.options.length) lossSelect.innerHTML = LOSS_TYPES.map(t => `<option value="${t}">${titleCase(t)}</option>`).join('');
        const currentLoss = (state.selectedCustomKey?.split('::')[0]) || 'water';
        if (!LOSS_TYPES.includes(lossSelect.value)) lossSelect.value = currentLoss;

        const stepSelect = document.getElementById('customStepFilter');
        if (!stepSelect.dataset.ready){
          stepSelect.innerHTML = `<option value="all">All claim steps</option>` + BASE_STEPS.map(step => `<option value="${step.id}">${escapeHtml(step.label)}</option>`).join('');
          stepSelect.dataset.ready = '1';
        }
      }

      function renderCustomizationList(){
        const lossType = document.getElementById('customLossTypeFilter').value || 'water';
        const stepFilter = document.getElementById('customStepFilter').value || 'all';
        const search = (document.getElementById('customSearch').value || '').trim().toLowerCase();

        const groups = BASE_STEPS.map(step => {
          const entries = step.items.map(item => {
            const cfg = getCustomization(lossType, item.id);
            return {
              key: `${lossType}::${item.id}`,
              id: item.id,
              label: item.label,
              canned: cfg.canned || '',
              preview: buildPhrasePreview(cfg),
              stepId: step.id,
              stepLabel: step.label
            };
          }).filter(entry => {
            if (stepFilter !== 'all' && entry.stepId !== stepFilter) return false;
            if (!search) return true;
            return [entry.label, entry.canned, entry.preview, entry.stepLabel].join(' ').toLowerCase().includes(search);
          });
          return { id: step.id, label: step.label, entries };
        }).filter(group => group.entries.length);

        const list = document.getElementById('customList');
        if (!groups.length){
          list.innerHTML = `<div class="meta">No checkbox outputs match this filter.</div>`;
          return;
        }
        list.innerHTML = groups.map(group => `
          <div class="custom-group">
            <h4>${escapeHtml(group.label)}</h4>
            <div class="custom-buttons">
              ${group.entries.map(entry => `
                <div class="custom-item ${state.selectedCustomKey === entry.key ? 'active' : ''}" data-custom-key="${entry.key}">
                  <div>
                    <div style="font-weight:700;">${escapeHtml(entry.label)}</div>
                    <div class="helper">${escapeHtml(shortText(entry.preview || entry.canned || 'No saved output yet.', 140))}</div>
                  </div>
                  <span class="pill">Edit</span>
                </div>`).join('')}
            </div>
          </div>`).join('');

        if (!groups.some(group => group.entries.some(x => x.key === state.selectedCustomKey))) state.selectedCustomKey = groups[0].entries[0].key;
        list.querySelectorAll('[data-custom-key]').forEach(item => item.addEventListener('click', () => {
          state.selectedCustomKey = item.dataset.customKey;
          renderCustomizationEditor();
          renderCustomizationList();
          saveState();
        }));
      }

      function renderCustomizationEditor(){
        const [lossType, itemId] = (state.selectedCustomKey || 'water::ack-assignment').split('::');
        const step = BASE_STEPS.find(s => s.items.some(i => i.id === itemId));
        const itemLabel = findItemLabel(itemId);
        const cfg = getCustomization(lossType, itemId);
        document.getElementById('customEditorTitle').textContent = `${titleCase(lossType)} • ${itemLabel}`;
        document.getElementById('customEditor').innerHTML = `
          <div class="alert">This output is tied to the <strong>${escapeHtml(itemLabel)}</strong> checkbox inside the <strong>${escapeHtml(step?.label || 'claim step')}</strong> section.</div>
          <div class="grid g2" style="margin-top:14px;">
            <div class="field"><label>Optional prefix</label><input id="customPrefix" value="${escapeHtml(cfg.prefix || '')}" placeholder="Example: Initial contact:" /></div>
            <div class="field"><label>Optional suffix</label><input id="customSuffix" value="${escapeHtml(cfg.suffix || '')}" placeholder="Example: follow-up remains pending." /></div>
            <div class="field" style="grid-column:1/-1"><label>Canned phrase</label><textarea id="customCanned" placeholder="Example: I contacted the insured, explained the claim process, and confirmed the immediate next handling steps.">${escapeHtml(cfg.canned || '')}</textarea></div>
            <div class="field" style="grid-column:1/-1">
              <label>Live preview</label>
              <div class="preview" id="customPreview">${escapeHtml(buildPhrasePreview(cfg))}</div>
            </div>
            <div class="field" style="grid-column:1/-1">
              <label>Example</label>
              <div class="hint">Example: <strong>Initial contact:</strong> I spoke with the insured, explained the claim process, and confirmed photos would be sent today. <strong>Next:</strong> inspection scheduling remains pending.</div>
            </div>
          </div>
          <div class="editor-actions">
            <button class="btn btn-primary" id="saveCustomBtn">Save Output</button>
            <button class="btn" id="resetCustomBtn" type="button">Clear Fields</button>
          </div>`;

        const updatePreview = () => {
          const previewCfg = {
            prefix: document.getElementById('customPrefix').value,
            canned: document.getElementById('customCanned').value,
            suffix: document.getElementById('customSuffix').value
          };
          document.getElementById('customPreview').textContent = buildPhrasePreview(previewCfg);
        };
        ['customPrefix','customCanned','customSuffix'].forEach(id => document.getElementById(id).addEventListener('input', updatePreview));
        document.getElementById('saveCustomBtn').addEventListener('click', () => {
          state.customization[lossType][itemId] = {
            prefix: document.getElementById('customPrefix').value,
            canned: document.getElementById('customCanned').value,
            suffix: document.getElementById('customSuffix').value
          };
          state.claims.filter(c => c.lossType === lossType).forEach(claim => claim.noteOutput = buildFileNote(claim));
          saveState();
          render();
        });
        document.getElementById('resetCustomBtn').addEventListener('click', () => {
          document.getElementById('customPrefix').value = '';
          document.getElementById('customCanned').value = '';
          document.getElementById('customSuffix').value = '';
          updatePreview();
        });
      }

      function renderManagerControls(){
        const metricGrid = document.getElementById('metricControlsGrid');
        metricGrid.innerHTML = ['contact','payment','cycle','quality','nps'].map(key => renderMetricControlCard(key)).join('');
        document.getElementById('colorGreen').value = state.thresholds.palette.green;
        document.getElementById('colorYellow').value = state.thresholds.palette.yellow;
        document.getElementById('colorRed').value = state.thresholds.palette.red;
        document.getElementById('thresholdPreview').innerHTML = `Contact green ≤ ${state.thresholds.contact.green} day(s), yellow ≤ ${state.thresholds.contact.yellow}. First payment green ≤ ${state.thresholds.payment.green} day(s), yellow ≤ ${state.thresholds.payment.yellow}. Projected cycle green ≤ ${state.thresholds.cycle.green} day(s), yellow ≤ ${state.thresholds.cycle.yellow}. Checklist quality green ≥ ${state.thresholds.quality.green}%, yellow ≥ ${state.thresholds.quality.yellow}%. NPS actions green ≥ ${state.thresholds.nps.green}%, yellow ≥ ${state.thresholds.nps.yellow}%.`;
        document.getElementById('npsDataInput').value = state.npsDataText || '';
        document.getElementById('npsInsights').textContent = formatNpsInsights(state.npsInsights);
        document.getElementById('npsDriverReference').textContent = researchDriverReference();
        const lossSel = document.getElementById('managerNoteLossType');
        if (lossSel) {
          if (!lossSel.options.length) lossSel.innerHTML = LOSS_TYPES.map(t => `<option value="${t}">${titleCase(t)}</option>`).join('');
          state.managerNoteLossType = state.managerNoteLossType || lossSel.value || LOSS_TYPES[0];
          if (LOSS_TYPES.includes(state.managerNoteLossType)) lossSel.value = state.managerNoteLossType;
          state.managerNoteStep = state.managerNoteStep || BASE_STEPS[0].id;
          renderManagerStepNoteWorkbench();
          lossSel.onchange = () => {
            state.managerNoteLossType = lossSel.value;
            renderManagerStepNoteWorkbench();
            saveState();
          };
        }

        const select = document.getElementById('featuredClaimSelect');
        select.innerHTML = state.claims.map(c => `<option value="${c.id}">${escapeHtml(c.insuredName)} • ${escapeHtml(c.claimNumber)}</option>`).join('');
        if (!select.value && state.claims[0]) select.value = state.claims[0].id;
        populateFeaturedClaimEditor();

        const hallLoss = document.getElementById('hallLossTypeInput');
        if (hallLoss && !hallLoss.options.length) hallLoss.innerHTML = LOSS_TYPES.map(t => `<option value="${t}">${titleCase(t)}</option>`).join('');
        const hallClaim = document.getElementById('hallClaimLinkInput');
        if (hallClaim) {
          const current = hallClaim.value;
          hallClaim.innerHTML = `<option value="">No linked claim</option>${state.claims.map(c => `<option value="${c.id}">${escapeHtml(c.insuredName)} • ${escapeHtml(c.claimNumber)}</option>`).join('')}`;
          if (current) hallClaim.value = current;
        }
        renderHallPreview();
        renderHallManagerList();

        const exceptions = [];
        getOverdueClaims().forEach(c => exceptions.push(`<div class="alert bad"><strong>${escapeHtml(c.insuredName)}</strong> is overdue for first contact or needs review of contact timeliness.</div>`));
        state.claims.filter(c => c.metrics.qualityScore < state.thresholds.quality.yellow).forEach(c => exceptions.push(`<div class="alert warn"><strong>${escapeHtml(c.insuredName)}</strong> is below the quality watch range at ${c.metrics.qualityScore}%.</div>`));
        state.claims.filter(c => c.metrics.npsScore < state.thresholds.nps.yellow).forEach(c => exceptions.push(`<div class="alert warn"><strong>${escapeHtml(c.insuredName)}</strong> may need stronger communication / NPS handling steps.</div>`));
        state.claims.filter(c => c.metrics.paymentDays !== null && c.metrics.paymentDays > state.thresholds.payment.yellow).forEach(c => exceptions.push(`<div class="alert warn"><strong>${escapeHtml(c.insuredName)}</strong> is outside the payment timeliness watch range at ${c.metrics.paymentDays} day(s).</div>`));
        state.claims.filter(c => c.metrics.projectedCycleDays > state.thresholds.cycle.yellow && c.status !== 'Closed').forEach(c => exceptions.push(`<div class="alert bad"><strong>${escapeHtml(c.insuredName)}</strong> is projecting above the cycle-time watch range at ${c.metrics.projectedCycleDays} day(s).</div>`));
        state.claims.filter(c => closureStatus(c).ready === false && c.status === 'Closed').forEach(c => exceptions.push(`<div class="alert bad"><strong>${escapeHtml(c.insuredName)}</strong> is marked closed but closure gates are incomplete.</div>`));
        document.getElementById('managerExceptions').innerHTML = exceptions.join('') || `<div class="meta">No current exceptions based on the selected controls.</div>`;

        const future = document.getElementById('futureMetrics');
        future.innerHTML = (state.futureMetrics || []).map((m, idx) => `
          <div class="future-metric" style="margin-bottom:10px;">
            <div class="grid g2">
              <div class="field"><label>Future metric name</label><input data-future-name="${idx}" value="${escapeHtml(m.name || '')}" placeholder="Example: Estimate supplement turnaround" /></div>
              <div class="field"><label>Manager note / definition</label><input data-future-desc="${idx}" value="${escapeHtml(m.description || '')}" placeholder="What should this metric measure once you have the target?" /></div>
            </div>
          </div>`).join('') || `<div class="meta">No future metric slots yet.</div>`;
        bindOpenClaimCards();
      }

      function renderManagerStepNoteWorkbench(){
        const lossSel = document.getElementById('managerNoteLossType');
        const toggleBar = document.getElementById('managerStepToggleBar');
        const textEl = document.getElementById('managerStepNoteText');
        const labelEl = document.getElementById('managerNoteStepLabel');
        const previewEl = document.getElementById('managerStepNotePreview');
        if (!lossSel || !toggleBar || !textEl || !labelEl || !previewEl) return;
        const lossType = state.managerNoteLossType || lossSel.value || LOSS_TYPES[0];
        const validStepIds = new Set(BASE_STEPS.map(step => step.id));
        if (!validStepIds.has(state.managerNoteStep)) state.managerNoteStep = BASE_STEPS[0].id;
        toggleBar.innerHTML = BASE_STEPS.map(step => `
          <button class="manager-step-pill ${state.managerNoteStep === step.id ? 'active' : ''}" type="button" data-manager-step="${step.id}">
            <div>${escapeHtml(step.label)}</div>
            <div class="helper">${escapeHtml(shortText(step.description, 64))}</div>
          </button>`).join('');
        const activeStep = BASE_STEPS.find(step => step.id === state.managerNoteStep) || BASE_STEPS[0];
        labelEl.textContent = activeStep.label;
        const currentText = getManagerStepNote(lossType, activeStep.id);
        textEl.value = currentText;
        previewEl.textContent = currentText || 'This reminder will show on the claim as a manager hint above Additional notes.';
        toggleBar.querySelectorAll('[data-manager-step]').forEach(btn => btn.addEventListener('click', () => {
          state.managerNoteStep = btn.dataset.managerStep;
          renderManagerStepNoteWorkbench();
          saveState();
        }));
        document.getElementById('managerPrevStepBtn').onclick = () => cycleManagerStep(-1);
        document.getElementById('managerNextStepBtn').onclick = () => cycleManagerStep(1);
        textEl.oninput = () => {
          previewEl.textContent = textEl.value.trim() || 'This reminder will show on the claim as a manager hint above Additional notes.';
        };
        document.getElementById('clearManagerStepNoteBtn').onclick = () => {
          textEl.value = '';
          previewEl.textContent = 'This reminder will show on the claim as a manager hint above Additional notes.';
        };
      }

      function cycleManagerStep(direction){
        const idx = BASE_STEPS.findIndex(step => step.id === state.managerNoteStep);
        const next = (idx + direction + BASE_STEPS.length) % BASE_STEPS.length;
        state.managerNoteStep = BASE_STEPS[next].id;
        renderManagerStepNoteWorkbench();
        saveState();
      }

      function populateFeaturedClaimEditor(){
        const claim = state.claims.find(c => c.id === document.getElementById('featuredClaimSelect').value) || state.claims[0];
        if (!claim) return;
        document.getElementById('featuredReasonTag').value = claim.featuredTag || 'Documentation';
        document.getElementById('featuredClaimReason').value = claim.featuredReason || '';
        document.getElementById('featuredClaimToggle').checked = claim.featured;
      }

      function saveFeaturedClaim(){
        const claim = state.claims.find(c => c.id === document.getElementById('featuredClaimSelect').value);
        if (!claim) return;
        claim.featured = document.getElementById('featuredClaimToggle').checked;
        claim.featuredTag = document.getElementById('featuredReasonTag').value;
        claim.featuredReason = document.getElementById('featuredClaimReason').value;
        touchClaim(claim, `${claim.featured ? 'Updated' : 'Removed'} featured claim settings.`);
        render();
      }

      function saveThresholds(){
        const next = defaultThresholds();
        ['contact','payment','cycle','quality','nps'].forEach(key => {
          const green = Number(document.getElementById(`metric-${key}-green`).value);
          const yellow = Number(document.getElementById(`metric-${key}-yellow`).value);
          const target = Number(document.getElementById(`metric-${key}-target`).value);
          next[key].green = clamp(isFinite(green) ? green : next[key].green, 0, 999);
          next[key].yellow = clamp(isFinite(yellow) ? yellow : next[key].yellow, 0, 999);
          next[key].target = clamp(isFinite(target) ? target : next[key].target, 0, 999);
        });
        next.palette = {
          green: document.getElementById('colorGreen').value || next.palette.green,
          yellow: document.getElementById('colorYellow').value || next.palette.yellow,
          red: document.getElementById('colorRed').value || next.palette.red
        };
        state.thresholds = next;
        render();
      }

      function createClaimFromIntake(){
        const insuredName = document.getElementById('intakeInsured').value.trim();
        const claim = makeMockClaim({
          insuredName,
          claimNumber: document.getElementById('intakeClaimNumber').value.trim(),
          policyNumber: document.getElementById('intakePolicyNumber').value.trim(),
          lossType: document.getElementById('intakeLossType').value,
          policyType: document.getElementById('intakePolicyType').value.trim(),
          status: document.getElementById('intakeStatus').value,
          lossDate: document.getElementById('intakeLossDate').value,
          notificationDate: document.getElementById('intakeNotificationDate').value || document.getElementById('intakeAssignmentDate').value || document.getElementById('intakeLossDate').value,
          assignmentDate: document.getElementById('intakeAssignmentDate').value,
          contactDate: document.getElementById('intakeContactDate').value,
          inspectionDate: document.getElementById('intakeInspectionDate').value,
          paymentDate: document.getElementById('intakePaymentDate').value,
          phone: formatPhone(document.getElementById('intakePhone').value.trim()),
          email: document.getElementById('intakeEmail').value.trim(),
          address: document.getElementById('intakeAddress').value.trim(),
          limits: {
            covA: document.getElementById('limitA').value.trim(),
            covB: document.getElementById('limitB').value.trim(),
            covC: document.getElementById('limitC').value.trim(),
            covD: document.getElementById('limitD').value.trim()
          },
          description: document.getElementById('intakeDescription').value.trim(),
          concerns: document.getElementById('intakeConcerns').value.trim(),
          nextAction: document.getElementById('intakeNextAction').value.trim(),
          pendingItems: document.getElementById('intakeNextAction').value.trim(),
          pinnedNote: buildInitialReviewNote(readIntake()),
          actionItems: document.getElementById('intakeNextAction').value.trim() ? [{ text: document.getElementById('intakeNextAction').value.trim(), createdAt: todayISO(), dueDate: '', completed: false, completedAt: '' }] : [],
          pinnedNotes: [{ text: buildInitialReviewNote(readIntake()), createdAt: todayISO() }],
          starred: document.getElementById('intakeStarred').checked,
          featured: document.getElementById('intakeFeatured').checked,
          featuredReason: document.getElementById('intakeFeatured').checked ? 'Created as a featured example from intake.' : ''
        });
        claim.steps[0].notes = `Intake created for ${claim.lossType} claim. Policy type ${claim.policyType || 'not entered'} and reported loss facts were captured during setup.`;
        claim.steps[0].items[0].checked = true;
        claim.steps[0].items[1].checked = Boolean(claim.policyType || claim.limits.covA || claim.limits.covB || claim.limits.covC || claim.limits.covD);
        claim.steps[0].items[2].checked = Boolean(claim.nextAction);
        claim.history.push({ ts: new Date().toISOString(), source: 'intake', text: 'Claim created from intake and quick-reference data.' });
        claim.noteOutput = buildFileNote(claim);
        state.claims.unshift(claim);
        state.activeClaimId = claim.id;
        state.activeTab = 'claims';
        clearIntake();
        render();
      }

      function createBlankClaim(){
        const claim = makeMockClaim({ insuredName: 'New Claim', claimNumber: '', policyNumber: '', lossType: 'water', policyType: '', status: 'Open' });
        claim.history.push({ ts: new Date().toISOString(), source: 'system', text: 'Blank claim created from Claims page.' });
        state.claims.unshift(claim);
        state.activeClaimId = claim.id;
        state.activeTab = 'claims';
        render();
      }

      function previewQuickRef(){
        const data = readIntake();
        const markup = buildQuickRefMarkup(data, false);
        document.getElementById('quickRefPreview').textContent = markup.replace(/<[^>]+>/g, '').replace(/\n{2,}/g, '\n\n');
      }

      function printQuickRef(){
        const data = readIntake();
        document.getElementById('printSheet').innerHTML = buildQuickRefMarkup(data, true);
        window.print();
      }

      function printClaimSummary(claim){
        document.getElementById('printSheet').innerHTML = buildQuickRefMarkup({
          insuredName: claim.insuredName, claimNumber: claim.claimNumber, policyNumber: claim.policyNumber, lossType: claim.lossType,
          policyType: claim.policyType, lossDate: claim.lossDate, notificationDate: claim.notificationDate, assignmentDate: claim.assignmentDate, contactDate: claim.contactDate, inspectionDate: claim.inspectionDate,
          phone: claim.phone, email: claim.email, address: claim.address, limits: claim.limits, description: claim.description, concerns: claim.concerns, nextAction: claim.nextAction,
          generatedNote: buildFileNote(claim)
        }, true);
        window.print();
      }


      function previewInitialReviewNote(){
        document.getElementById('initialReviewPreview').value = buildInitialReviewNote(readIntake());
      }


      function printInitialReviewNote(){
        const data = readIntake();
        const note = buildInitialReviewNote(data);
        document.getElementById('initialReviewPreview').value = note;
        document.getElementById('printSheet').innerHTML = buildNotePrintMarkup('Standardized Initial Claim Review Note', note, data);
        window.print();
      }

      function printGeneratedFileNote(claim){
        const note = document.getElementById('fileNoteOutput')?.value || buildFileNote(claim);
        document.getElementById('printSheet').innerHTML = buildNotePrintMarkup('Generated Claim File Note', note, claim);
        window.print();
      }

      function buildNotePrintMarkup(title, note, source){
        const limits = source.limits || {};
        return `<div class="quickref-sheet-inner">
          <h1 style="margin:0 0 10px;font-size:24px;">${escapeHtml(title)}</h1>
          <div class="print-grid">
            <div class="print-card">
              <h3>Claim Snapshot</h3>
              <div class="print-line"><strong>Insured:</strong> ${escapeHtml(source.insuredName || '—')}</div>
              <div class="print-line"><strong>Claim #:</strong> ${escapeHtml(source.claimNumber || '—')}</div>
              <div class="print-line"><strong>Policy #:</strong> ${escapeHtml(source.policyNumber || '—')}</div>
              <div class="print-line"><strong>Loss type:</strong> ${escapeHtml(titleCase(source.lossType || ''))}</div>
              <div class="print-line"><strong>Policy type:</strong> ${escapeHtml(source.policyType || '—')}</div>
              <div class="print-line"><strong>Loss date:</strong> ${escapeHtml(formatDate(source.lossDate))}</div>
              <div class="print-line"><strong>Assignment:</strong> ${escapeHtml(formatDate(source.assignmentDate))}</div>
              <div class="print-line"><strong>Contact:</strong> ${escapeHtml(formatDate(source.contactDate))}</div>
              <div class="print-line"><strong>Inspection:</strong> ${escapeHtml(formatDate(source.inspectionDate))}</div>
              <div class="print-line"><strong>Payment:</strong> ${escapeHtml(formatDate(source.paymentDate))}</div>
              <div class="print-line"><strong>Phone:</strong> ${escapeHtml(source.phone || '—')}</div>
              <div class="print-line"><strong>Email:</strong> ${escapeHtml(source.email || '—')}</div>
              <div class="print-line"><strong>Location:</strong> ${escapeHtml(source.address || '—')}</div>
            </div>
            <div class="print-card">
              <h3>Coverage / Quick Facts</h3>
              <div class="print-line"><strong>Coverage A:</strong> ${escapeHtml(limits.covA || '—')}</div>
              <div class="print-line"><strong>Coverage B:</strong> ${escapeHtml(limits.covB || '—')}</div>
              <div class="print-line"><strong>Coverage C:</strong> ${escapeHtml(limits.covC || '—')}</div>
              <div class="print-line"><strong>Coverage D:</strong> ${escapeHtml(limits.covD || '—')}</div>
              <div class="print-line"><strong>Reported damages:</strong> ${escapeHtml(source.description || '—')}</div>
              <div class="print-line"><strong>Concerns:</strong> ${escapeHtml(source.concerns || '—')}</div>
              <div class="print-line"><strong>Next action:</strong> ${escapeHtml(source.nextAction || '—')}</div>
            </div>
          </div>
          <div class="print-card" style="margin-top:16px;">
            <h3>${escapeHtml(title)}</h3>
            <div style="white-space:pre-wrap;line-height:1.55;font-size:13px;">${escapeHtml(note || '')}</div>
          </div>
        </div>`;
      }

      async function copyInitialReviewNote(){
        const note = buildInitialReviewNote(readIntake());
        document.getElementById('initialReviewPreview').value = note;
        await navigator.clipboard.writeText(note);
        alert('Initial claim review note copied.');
      }

      function defaultInitialReviewTemplates(){
        return {
          standard: {
            name: 'Standard initial review',
            body: `Initial claim review completed for {insuredName} on claim {claimNumber} under policy {policyNumber} ({policyType}).

Loss type is {lossType}. Date of loss: {lossDate}. Notification date: {notificationDate}. Assignment date: {assignmentDate}. First contact date: {contactDate}. Inspection date: {inspectionDate}. First payment date: {paymentDate}.

Loss location: {address}. Contact information includes phone {phone} and email {email}. Policy limits captured during intake: {limits}.

Reported damages / loss facts: {description}

Insured concerns or expectations: {concerns}

Planned immediate handling steps: {nextAction}

This standardized initial review note was prepared from the intake sheet for file setup, early handling, and quick follow-up reference.`
          },
          concise: {
            name: 'Concise setup note',
            body: `Initial review completed for {insuredName} on claim {claimNumber}. {lossType} loss reported for {lossDate} under policy {policyNumber}.

Notification: {notificationDate}. Assignment: {assignmentDate}. Contact: {contactDate}. Inspection: {inspectionDate}. Payment: {paymentDate}.

Location: {address}. Limits: {limits}.

Reported facts: {description}

Concerns: {concerns}

Next steps: {nextAction}`
          }
        };
      }

      function renderInitialReviewTemplateControls(){
        const select = document.getElementById('initialReviewTemplateSelect');
        const nameInput = document.getElementById('initialReviewTemplateName');
        const editor = document.getElementById('initialReviewTemplateEditor');
        if (!select || !nameInput || !editor) return;
        const templates = state.initialReviewTemplates || defaultInitialReviewTemplates();
        const keys = Object.keys(templates);
        if (!state.selectedInitialReviewTemplate || !templates[state.selectedInitialReviewTemplate]) state.selectedInitialReviewTemplate = keys[0];
        select.innerHTML = keys.map(key => `<option value="${key}">${escapeHtml(templates[key].name || key)}</option>`).join('');
        select.value = state.selectedInitialReviewTemplate;
        const selected = templates[state.selectedInitialReviewTemplate];
        nameInput.value = selected?.name || '';
        editor.value = selected?.body || '';
      }

      function handleTemplateSelectionChange(e){
        state.selectedInitialReviewTemplate = e.target.value;
        renderInitialReviewTemplateControls();
        previewInitialReviewNote();
        saveState();
      }

      function slugifyTemplateName(value){
        return (value || 'custom-template').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || `custom-${Date.now()}`;
      }

      function saveInitialReviewTemplate(){
        const name = document.getElementById('initialReviewTemplateName')?.value.trim() || 'Custom template';
        const body = document.getElementById('initialReviewTemplateEditor')?.value.trim();
        if (!body) return alert('Enter template text before saving.');
        let key = state.selectedInitialReviewTemplate || slugifyTemplateName(name);
        if (key === 'standard' || key === 'concise') key = slugifyTemplateName(name);
        state.initialReviewTemplates[key] = { name, body };
        state.selectedInitialReviewTemplate = key;
        renderInitialReviewTemplateControls();
        previewInitialReviewNote();
        saveState();
      }

      function createInitialReviewTemplate(){
        const nameInput = document.getElementById('initialReviewTemplateName');
        const editor = document.getElementById('initialReviewTemplateEditor');
        if (nameInput) nameInput.value = '';
        if (editor) editor.value = '';
        state.selectedInitialReviewTemplate = `custom-${Date.now()}`;
      }

      function applyTemplateTokens(template, data){
        const limits = [data.limits?.covA ? `Coverage A ${data.limits.covA}` : '', data.limits?.covB ? `Coverage B ${data.limits.covB}` : '', data.limits?.covC ? `Coverage C ${data.limits.covC}` : '', data.limits?.covD ? `Coverage D ${data.limits.covD}` : ''].filter(Boolean).join(', ') || 'Not entered';
        const tokenMap = {
          insuredName: data.insuredName || 'the insured',
          claimNumber: data.claimNumber || 'not entered',
          policyNumber: data.policyNumber || 'not entered',
          policyType: data.policyType || 'policy type not entered',
          lossType: titleCase(data.lossType || 'property'),
          lossDate: formatDate(data.lossDate),
          notificationDate: formatDate(data.notificationDate || data.assignmentDate || data.lossDate),
          assignmentDate: formatDate(data.assignmentDate),
          contactDate: formatDate(data.contactDate),
          inspectionDate: formatDate(data.inspectionDate),
          paymentDate: formatDate(data.paymentDate),
          address: data.address || 'not entered',
          phone: data.phone || 'not entered',
          email: data.email || 'not entered',
          limits,
          description: data.description || 'not entered',
          concerns: data.concerns || 'not entered',
          nextAction: data.nextAction || 'not entered'
        };
        return String(template || '').replace(/\{(\w+)\}/g, (_, key) => tokenMap[key] ?? '');
      }

      function buildInitialReviewNote(data){
        const parts = [];
        parts.push(`Initial claim review completed for ${data.insuredName || 'the insured'} on claim ${data.claimNumber || 'not entered'} under policy ${data.policyNumber || 'not entered'}${data.policyType ? ` (${data.policyType})` : ''}.`);
        parts.push(`Loss type is ${titleCase(data.lossType || 'property')} with reported date of loss ${formatDate(data.lossDate)}. Notification date is ${formatDate(data.notificationDate || data.assignmentDate)}. Notification date is ${formatDate(data.notificationDate || data.assignmentDate)}. Assignment date is ${formatDate(data.assignmentDate)}, first contact date is ${formatDate(data.contactDate)}, inspection date is ${formatDate(data.inspectionDate)}, and first payment date is ${formatDate(data.paymentDate)}.`);
        if (data.address) parts.push(`Loss location documented as ${data.address}. Contact information on file includes phone ${data.phone || 'not entered'} and email ${data.email || 'not entered'}.`);
        const limits = [data.limits?.covA ? `Coverage A ${data.limits.covA}` : '', data.limits?.covB ? `Coverage B ${data.limits.covB}` : '', data.limits?.covC ? `Coverage C ${data.limits.covC}` : '', data.limits?.covD ? `Coverage D ${data.limits.covD}` : ''].filter(Boolean).join(', ');
        if (limits) parts.push(`Policy limits captured during intake include ${limits}.`);
        if (data.description) parts.push(`Reported damages / loss facts: ${data.description}`);
        if (data.concerns) parts.push(`Insured concerns or expectations: ${data.concerns}`);
        if (data.nextAction) parts.push(`Planned immediate handling steps: ${data.nextAction}`);
        parts.push('This standardized initial review note was prepared from the intake sheet for file setup, early handling, and quick follow-up reference.');
        return parts.join('\n\n');
      }

      function readIntake(){
        return {
          insuredName: document.getElementById('intakeInsured').value.trim(),
          claimNumber: document.getElementById('intakeClaimNumber').value.trim(),
          policyNumber: document.getElementById('intakePolicyNumber').value.trim(),
          lossType: document.getElementById('intakeLossType').value,
          policyType: document.getElementById('intakePolicyType').value.trim(),
          status: document.getElementById('intakeStatus').value,
          lossDate: document.getElementById('intakeLossDate').value,
          notificationDate: document.getElementById('intakeNotificationDate').value || document.getElementById('intakeAssignmentDate').value || document.getElementById('intakeLossDate').value,
          assignmentDate: document.getElementById('intakeAssignmentDate').value,
          contactDate: document.getElementById('intakeContactDate').value,
          inspectionDate: document.getElementById('intakeInspectionDate').value,
          paymentDate: document.getElementById('intakePaymentDate').value,
          phone: formatPhone(document.getElementById('intakePhone').value.trim()),
          email: document.getElementById('intakeEmail').value.trim(),
          address: document.getElementById('intakeAddress').value.trim(),
          limits: {
            covA: document.getElementById('limitA').value.trim(),
            covB: document.getElementById('limitB').value.trim(),
            covC: document.getElementById('limitC').value.trim(),
            covD: document.getElementById('limitD').value.trim()
          },
          description: document.getElementById('intakeDescription').value.trim(),
          concerns: document.getElementById('intakeConcerns').value.trim(),
          nextAction: document.getElementById('intakeNextAction').value.trim(),
          generatedNote: ''
        };
      }

      function buildQuickRefMarkup(data, html){
        const note = data.generatedNote || [
          data.description ? `Reported damages: ${data.description}` : '',
          data.concerns ? `Insured concerns: ${data.concerns}` : '',
          data.nextAction ? `Immediate next action: ${data.nextAction}` : ''
        ].filter(Boolean).join('\n');
        if (!html) return `Claim Quick Reference\n\nInsured: ${data.insuredName || '—'}\nClaim #: ${data.claimNumber || '—'}\nPolicy #: ${data.policyNumber || '—'}\nLoss Type: ${titleCase(data.lossType || '')}\nPolicy Type: ${data.policyType || '—'}\nLoss Date: ${formatDate(data.lossDate)}\nNotification: ${formatDate(data.notificationDate || data.assignmentDate)}\nAssignment: ${formatDate(data.assignmentDate)}\nFirst Contact: ${formatDate(data.contactDate)}\nInspection: ${formatDate(data.inspectionDate)}\nPhone: ${data.phone || '—'}\nEmail: ${data.email || '—'}\nLocation: ${data.address || '—'}\nCoverage A: ${data.limits.covA || '—'}\nCoverage B: ${data.limits.covB || '—'}\nCoverage C: ${data.limits.covC || '—'}\nCoverage D: ${data.limits.covD || '—'}\n\nReported Damages\n${data.description || '—'}\n\nInsured Concerns\n${data.concerns || '—'}\n\nNext Action\n${data.nextAction || '—'}\n\nField / File Notes\n${note || '—'}`;
        return `
          <h1 style="margin:0 0 10px;">Claim Quick Reference</h1>
          <div class="print-small">Printed ${new Date().toLocaleString()}</div>
          <div class="print-grid" style="margin-top:14px;">
            <div class="print-card">
              <h3>Claim Summary</h3>
              ${printLine('Insured', data.insuredName)}
              ${printLine('Claim #', data.claimNumber)}
              ${printLine('Policy #', data.policyNumber)}
              ${printLine('Loss type', titleCase(data.lossType || ''))}
              ${printLine('Policy type', data.policyType)}
              ${printLine('Loss date', formatDate(data.lossDate))}
              ${printLine('Notification', formatDate(data.notificationDate || data.assignmentDate))}
              ${printLine('Assignment', formatDate(data.assignmentDate))}
              ${printLine('First contact', formatDate(data.contactDate))}
              ${printLine('Inspection', formatDate(data.inspectionDate))}
              ${printLine('First payment', formatDate(data.paymentDate))}
              ${printLine('Phone', data.phone)}
              ${printLine('Email', data.email)}
            </div>
            <div class="print-card">
              <h3>Location & Limits</h3>
              ${printLine('Location', data.address)}
              ${printLine('Coverage A', data.limits.covA)}
              ${printLine('Coverage B', data.limits.covB)}
              ${printLine('Coverage C', data.limits.covC)}
              ${printLine('Coverage D', data.limits.covD)}
            </div>
            <div class="print-card">
              <h3>Loss Facts</h3>
              <div class="print-line">${escapeHtml(data.description || '—')}</div>
            </div>
            <div class="print-card">
              <h3>Insured Concerns / Next Action</h3>
              <div class="print-line"><strong>Concerns:</strong> ${escapeHtml(data.concerns || '—')}</div>
              <div class="print-line"><strong>Next action:</strong> ${escapeHtml(data.nextAction || '—')}</div>
            </div>
            <div class="print-card" style="grid-column:1/-1;">
              <h3>Field / File Notes</h3>
              <div class="print-line">${escapeHtml(note || '—').replace(/\n/g,'<br>')}</div>
            </div>
          </div>`;
      }

      function printLine(label, value){ return `<div class="print-line"><strong>${escapeHtml(label)}:</strong> ${escapeHtml(value || '—')}</div>`; }


      function normalizeNoteList(items){
        return (items || []).filter(item => item !== null && item !== undefined && item !== '').map(item => {
          if (typeof item === 'string') return { text: item, createdAt: todayISO() };
          return { text: String(item.text || '').trim(), createdAt: item.createdAt || todayISO() };
        }).filter(item => item.text);
      }

      function normalizeActionItems(items){
        return (items || []).filter(item => item !== null && item !== undefined && item !== '').map(item => {
          if (typeof item === 'string') return { text: item, createdAt: todayISO(), dueDate: '', completed: false, completedAt: '' };
          return {
            text: String(item.text || '').trim(),
            createdAt: item.createdAt || todayISO(),
            dueDate: item.dueDate || '',
            completed: Boolean(item.completed),
            completedAt: item.completedAt || ''
          };
        }).filter(item => item.text);
      }

      function noteItemText(item){
        return typeof item === 'string' ? item : String(item?.text || '').trim();
      }

      function noteItemDate(item){
        return formatDateMMDDYYYY(typeof item === 'string' ? todayISO() : (item?.createdAt || todayISO()));
      }

      function formatDateMMDDYYYY(value){
        if (!value) return '—';
        const d = new Date(value + (String(value).length <= 10 ? 'T00:00:00' : ''));
        if (Number.isNaN(d.getTime())) return '—';
        return `${String(d.getMonth()+1).padStart(2,'0')}/${String(d.getDate()).padStart(2,'0')}/${d.getFullYear()}`;
      }

      function daysUntil(dateStr){
        if (!dateStr) return null;
        const start = new Date(todayISO() + 'T00:00:00');
        const end = new Date(dateStr + 'T00:00:00');
        if (Number.isNaN(end.getTime())) return null;
        return Math.round((end - start) / 86400000);
      }

      function actionStatusMeta(entry){
        if (entry.completed) return { status:'ok', label:'Completed' };
        const days = daysUntil(entry.dueDate);
        if (days === null) return { status:'warn', label:'No target date' };
        if (days < 0) return { status:'bad', label:`${Math.abs(days)} day(s) overdue` };
        if (days === 0) return { status:'warn', label:'Due today' };
        if (days <= 2) return { status:'warn', label:`${days} day(s) left` };
        return { status:'ok', label:`${days} day(s) left` };
      }

      function getActiveClaim(){ return state.claims.find(c => c.id === state.activeClaimId) || state.claims[0] || null; }

      function computeMetrics(claim){
        const totalItems = claim.steps.reduce((sum, step) => sum + step.items.length, 0);
        const completedItems = claim.steps.reduce((sum, step) => sum + step.items.filter(i => i.checked).length, 0);
        const progress = totalItems ? Math.round((completedItems / totalItems) * 100) : 0;
        const openItems = Math.max(totalItems - completedItems, 0);
        const nextActionLabel = findNextActionLabel(claim);
        const baseStartDate = claim.notificationDate || claim.assignmentDate || '';
        const contactDays = baseStartDate ? daysBetween(baseStartDate, claim.contactDate || todayISO()) : null;
        const contactDaysLabel = contactDays === null ? '—' : `${contactDays} day(s)`;
        const contactStatus = contactDays === null ? 'warn' : metricStatus(contactDays, state.thresholds.contact, true);
        const contactMetricText = claim.contactDate ? 'From assignment to first contact' : 'Waiting on documented first contact';
        const paymentDays = baseStartDate && claim.paymentDate ? daysBetween(baseStartDate, claim.paymentDate) : null;
        const paymentDaysLabel = paymentDays === null ? '—' : `${paymentDays} day(s)`;
        const paymentStatus = paymentDays === null ? 'warn' : metricStatus(paymentDays, state.thresholds.payment, true);
        const paymentMetricText = claim.paymentDate ? 'From assignment to first payment' : 'Waiting on documented first payment';
        const daysOpen = baseStartDate ? Math.max(daysBetween(baseStartDate, todayISO()), 1) : 0;
        let projectedCycleDays = claim.status === 'Closed' ? daysOpen : (progress > 0 ? Math.round(daysOpen / Math.max(progress / 100, 0.05)) : state.thresholds.cycle.yellow + 10);
        if (!isFinite(projectedCycleDays)) projectedCycleDays = state.thresholds.cycle.target;
        const projectedCycleLabel = `${projectedCycleDays} day(s)`;
        const cycleStatus = metricStatus(projectedCycleDays, state.thresholds.cycle, true);
        const qualityScore = progress;
        const qualityStatus = metricStatus(qualityScore, state.thresholds.quality, false);
        const driverMap = getNpsDriverMap();
        let possible = 0;
        let earned = 0;
        const matched = [];
        driverMap.forEach(driver => {
          possible += driver.weight;
          if (claimMatchesDriver(claim, driver)) { earned += driver.weight; matched.push(driver.label); }
        });
        const npsScore = possible ? Math.round((earned / possible) * 100) : 0;
        const npsStatus = metricStatus(npsScore, state.thresholds.nps, false);
        const npsMetricText = matched.length ? matched.slice(0,3).join(' • ') : 'No key drivers documented yet';
        const npsLikelihood = npsScore >= state.thresholds.nps.green ? 'High positive NPS likelihood' : npsScore >= state.thresholds.nps.yellow ? 'Moderate positive NPS likelihood' : 'Low positive NPS likelihood';
        return { totalItems, completedItems, progress, openItems, nextActionLabel, contactDays, contactDaysLabel, contactMetricText, contactStatus, paymentDays, paymentDaysLabel, paymentMetricText, paymentStatus, projectedCycleDays, projectedCycleLabel, cycleMetricText:'Estimated from age and progress', cycleStatus, qualityScore, qualityStatus, npsScore, npsMetricText, npsStatus, npsLikelihood, npsMatchedDrivers: matched };
      }

      function findNextActionLabel(claim){
        for (const step of claim.steps){
          const open = step.items.find(item => !item.checked);
          if (open) return open.label;
        }
        return 'All checklist items complete';
      }

      function buildFileNote(claim){
        const pieces = [];
        pieces.push(`Initial handling update for ${claim.insuredName || 'the insured'} on claim ${claim.claimNumber || 'not entered'} involving a ${claim.lossType || 'property'} loss reported ${formatDate(claim.lossDate)} under policy ${claim.policyNumber || 'not entered'}${claim.policyType ? ` (${claim.policyType})` : ''}.`);
        if (claim.notificationDate) pieces.push(`Claim notification date: ${formatDate(claim.notificationDate)}.`);
        if (claim.description) pieces.push(`Reported loss facts: ${claim.description}`);
        if (claim.concerns) pieces.push(`The insured's main concerns are: ${claim.concerns}`);
        const pinnedNotes = normalizeNoteList(claim.pinnedNotes || []);
        const actionItems = normalizeActionItems(claim.actionItems || []);
        if (pinnedNotes.length) {
          const noteText = pinnedNotes.slice(0,4).map(n => `${noteItemDate(n)} - ${noteItemText(n)}`).join(' | ');
          pieces.push(`Pinned notes for quick reference: ${noteText}`);
        }
        const openActionItems = actionItems.filter(item => !item.completed);
        if (openActionItems.length) {
          const actionText = openActionItems.slice(0,4).map(item => {
            const due = item.dueDate ? ` due ${formatDate(item.dueDate)}` : '';
            return `${noteItemText(item)}${due}`;
          }).join(' | ');
          pieces.push(`Current pending items / action plan: ${actionText}`);
        }
        if (claim.nextAction) pieces.push(`Current next step: ${claim.nextAction}`);
        if (claim.paymentDate) pieces.push(`First payment was issued on ${formatDate(claim.paymentDate)}.`);

        claim.steps.forEach(step => {
          const sectionPieces = [];
          const checkedItems = step.items.filter(i => i.checked);
          const trimmedMain = (step.notes || '').trim();
          if (trimmedMain) sectionPieces.push(trimmedMain);
          checkedItems.forEach(item => {
            const cfg = getCustomization(claim.lossType, item.id);
            const phrase = composeCustomizationSentence(cfg);
            if (phrase && !sectionPieces.includes(phrase)) sectionPieces.push(phrase);
          });
          if (sectionPieces.length) pieces.push(sectionPieces.join(' '));
        });

        const metrics = claim.metrics || computeMetrics(claim);
        const closure = closureStatus(claim);
        pieces.push(`Checklist completion currently stands at ${metrics.progress}% with ${metrics.completedItems} of ${metrics.totalItems} handling items documented.`);
        pieces.push(closure.text);
        return improveFileNoteText(pieces.filter(Boolean).join('\n\n'));
      }

      function closureStatus(claim){
        const checks = [
          { ok: Boolean(claim.contactDate) || isItemChecked(claim, 'attempt-contact'), label: 'initial contact documented' },
          { ok: Boolean(claim.inspectionDate) || isItemChecked(claim, 'scheduled-inspection'), label: 'inspection documented' },
          { ok: claim.steps.some(s => s.notes.trim()), label: 'step notes entered' },
          { ok: isItemChecked(claim, 'payment-status') || claim.status !== 'Closed', label: 'resolution status documented' }
        ];
        const missing = checks.filter(c => !c.ok).map(c => c.label);
        return missing.length ? { ready:false, text:`Closure gate not yet met: missing ${missing.join(', ')}.` } : { ready:true, text:'Closure gate is satisfied based on current claim information.' };
      }

      function isItemChecked(claim, itemId){
        return claim.steps.some(step => step.items.some(item => item.id === itemId && item.checked));
      }

      function findItem(claim, itemId){
        for (const step of claim.steps){
          const item = step.items.find(i => i.id === itemId);
          if (item) return item;
        }
        return null;
      }

      function findItemLabel(itemId){
        for (const step of BASE_STEPS){
          const item = step.items.find(i => i.id === itemId);
          if (item) return item.label;
        }
        return itemId;
      }

      function getCustomization(lossType, itemId){
        return state.customization?.[lossType]?.[itemId] || { prefix:'', canned:'', suffix:'' };
      }

      function flattenCustomization(lossType){
        return BASE_STEPS.flatMap(step => step.items.map(item => ({
          key: `${lossType}::${item.id}`,
          label: `${step.label} — ${item.label}`,
          canned: getCustomization(lossType, item.id).canned || ''
        })));
      }

      function composeCustomizationSentence(cfg){
        let out = [cfg.prefix, cfg.canned, cfg.suffix].filter(Boolean).join(' ').replace(/\s+/g,' ').trim();
        out = out
          .replace(/\bI made prompt initial contact with the insured to acknowledge the claim and start handling\b/gi, 'I promptly contacted the insured, acknowledged the claim, and began handling.')
          .replace(/\bInspection timing was addressed and the field visit was scheduled or completed as needed\b/gi, 'I addressed inspection timing and scheduled or completed the field visit as needed.')
          .replace(/\bI documented the current payment, denial, or settlement status and the basis for that position\b/gi, 'I documented the current payment, denial, or settlement status and the basis for that decision.');
        out = out.replace(/\s+/g,' ').trim();
        if (!out) return '';
        out = out.charAt(0).toUpperCase() + out.slice(1);
        if (!/[.!?]$/.test(out)) out += '.';
        return out;
      }

      function buildPhrasePreview(cfg){
        return composeCustomizationSentence(cfg) || 'Nothing entered yet.';
      }

      function summaryCell(label, value){
        return `<div class="summary-cell"><div class="summary-label">${label}</div><div class="summary-value">${value || '—'}</div></div>`;
      }

      function progressClass(progress){
        return metricStatus(progress, state.thresholds.quality, false);
      }

      function getOverdueClaims(){
        return state.claims.filter(claim => {
          if (claim.contactDate || claim.status === 'Closed') return false;
          if (!claim.assignmentDate) return false;
          const days = daysBetween(claim.assignmentDate, todayISO());
          return days > state.thresholds.contact.yellow;
        });
      }

      function defaultThresholds(){
        return {
          contact: { green: 1, yellow: 2, target: 1 },
          payment: { green: 3, yellow: 7, target: 5 },
          cycle: { green: 14, yellow: 21, target: 18 },
          quality: { green: 90, yellow: 75, target: 85 },
          nps: { green: 90, yellow: 75, target: 85 },
          palette: { green: '#15803d', yellow: '#b7791f', red: '#c0392b' }
        };
      }

      function migrateThresholds(existing){
        const base = defaultThresholds();
        if (!existing) return base;
        if ('green' in existing || 'yellow' in existing || 'overdueContactDays' in existing){
          base.quality.green = Number(existing.green) || base.quality.green;
          base.quality.yellow = Number(existing.yellow) || base.quality.yellow;
          base.contact.yellow = Number(existing.overdueContactDays) || base.contact.yellow;
          base.contact.green = Math.max(0, base.contact.yellow - 1);
          return base;
        }
        return {
          contact: { ...base.contact, ...(existing.contact || {}) },
          payment: { ...base.payment, ...(existing.payment || {}) },
          cycle: { ...base.cycle, ...(existing.cycle || {}) },
          quality: { ...base.quality, ...(existing.quality || {}) },
          nps: { ...base.nps, ...(existing.nps || {}) },
          palette: { ...base.palette, ...(existing.palette || {}) }
        };
      }

      function metricStatus(value, thresholds, lowerIsBetter = false){
        if (value === null || value === undefined || value === '') return 'warn';
        if (lowerIsBetter){
          if (value <= thresholds.green) return 'ok';
          if (value <= thresholds.yellow) return 'warn';
          return 'bad';
        }
        if (value >= thresholds.green) return 'ok';
        if (value >= thresholds.yellow) return 'warn';
        return 'bad';
      }

      function getStoplightColor(value, thresholds, lowerIsBetter = false){
        const status = metricStatus(value, thresholds, lowerIsBetter);
        return status === 'ok' ? state.thresholds.palette.green : status === 'warn' ? state.thresholds.palette.yellow : state.thresholds.palette.red;
      }

      function metricTile(label, value, sub, status){
        const color = status === 'ok' ? state.thresholds.palette.green : status === 'warn' ? state.thresholds.palette.yellow : state.thresholds.palette.red;
        return `<div class="metric-tile"><div class="metric-name">${escapeHtml(label)}</div><div class="metric-value" style="color:${color};">${escapeHtml(value)}</div><div class="metric-sub">${escapeHtml(sub)}</div></div>`;
      }

      function renderMetricControlCard(key){
        const map = { contact: ['Contact timeliness','Lower is better. Days from assignment to documented first contact.'], payment:['First payment timeliness','Lower is better. Days from assignment to first documented payment.'], cycle:['Projected cycle time','Lower is better. Estimated total days based on age and completion.'], quality:['Checkmark quality','Higher is better. Based on checklist completion and handling execution.'], nps:['Positive NPS steps','Higher is better. Based on communication-oriented handling steps and documented service behaviors.'] };
        const cfg = state.thresholds[key];
        return `<div class="metric-box"><h4>${map[key][0]}</h4><div class="hint">${map[key][1]}</div><div class="grid g3"><div class="field"><label>Green</label><input id="metric-${key}-green" type="number" value="${cfg.green}" /></div><div class="field"><label>Yellow</label><input id="metric-${key}-yellow" type="number" value="${cfg.yellow}" /></div><div class="field"><label>Target</label><input id="metric-${key}-target" type="number" value="${cfg.target}" /></div></div></div>`;
      }

      function addFutureMetric(){
        state.futureMetrics.push({ name:'', description:'' });
        renderManagerControls(); saveState();
      }

      function saveFutureMetrics(){
        const names = [...document.querySelectorAll('[data-future-name]')];
        state.futureMetrics = names.map((input, idx) => ({
          name: input.value.trim(),
          description: (document.querySelector(`[data-future-desc="${idx}"]`)?.value || '').trim()
        })).filter(m => m.name || m.description);
        saveState();
        renderManagerControls();
      }


      function researchDriverReference(){
        return `Default positive NPS drivers used in this build:
• easy communication and prompt callbacks
• empathy / courtesy
• transparency and clear process explanations
• professionalism / ownership
• speed of settlement or payment
• status tracking and proactive updates`;
      }

      function analyzeNpsDriverText(text){
        const source = String(text || '').toLowerCase();
        const library = [
          { label:'Easy communication', keywords:['communication','callback','reach','responsive','response','text update'], weight:24, items:['attempt-contact','discussed-process'] },
          { label:'Empathy / courtesy', keywords:['empathy','courtesy','care','concern','understood','listen'], weight:18, items:['captured-concerns'] },
          { label:'Transparency / clear process', keywords:['clear','transparent','expectations','process','coverage explanation','status'], weight:20, items:['discussed-process','communicated-eval'] },
          { label:'Professional ownership', keywords:['professional','knowledge','ownership','follow through','handled'], weight:14, items:['set-plan','communicated-eval'] },
          { label:'Fast payment / resolution', keywords:['payment','settlement','speed','fast','quick','timely'], weight:24, items:['payment-status'] }
        ];
        return library.map(driver => ({...driver, hits: driver.keywords.reduce((sum,k)=> sum + (source.includes(k) ? 1 : 0), 0)})).sort((a,b)=> (b.hits||0) - (a.hits||0) || b.weight-a.weight);
      }

      function formatNpsInsights(insights){
        if (!insights || !insights.length) return 'No NPS driver analysis has been saved yet.';
        const top = insights.slice(0,5).map((d,idx)=> `${idx+1}. ${d.label} — weight ${d.weight}${d.hits ? ` • matched ${d.hits} keyword(s) from manager input` : ' • default driver retained'}`).join('\n');
        return `Top positive NPS drivers in the current model:
${top}

Claim-level NPS likelihood is scored from these drivers plus the related checklist activity.`;
      }

      function analyzeAndRenderNpsData(){
        state.npsDataText = document.getElementById('npsDataInput').value;
        state.npsInsights = analyzeNpsDriverText(state.npsDataText);
        document.getElementById('npsInsights').textContent = formatNpsInsights(state.npsInsights);
        state.claims.forEach(c => c.metrics = computeMetrics(c));
        saveState();
        renderMainPage();
        renderClaimWorkspace();
      }

      function saveNpsData(){
        analyzeAndRenderNpsData();
        alert('NPS data and driver analysis saved.');
      }

      function saveManagerStepNote(){
        const lossType = document.getElementById('managerNoteLossType').value;
        const stepId = state.managerNoteStep || BASE_STEPS[0].id;
        const note = document.getElementById('managerStepNoteText').value.trim();
        state.managerStepNotes[lossType] = state.managerStepNotes[lossType] || {};
        state.managerStepNotes[lossType][stepId] = note;
        saveState();
        renderClaimWorkspace();
        renderManagerControls();
        alert('Manager note saved.');
      }

      function getManagerStepNote(lossType, stepId){
        return state.managerStepNotes?.[lossType]?.[stepId] || '';
      }

      function setupNpsDropzone(){
        const dropzone = document.getElementById('npsDropzone');
        const input = document.getElementById('npsFileInput');
        if (!dropzone || !input) return;
        dropzone.onclick = () => input.click();
        input.onchange = () => {
          if (input.files?.length) handleNpsFiles(input.files);
        };
        ['dragenter','dragover'].forEach(evt => dropzone.addEventListener(evt, e => { e.preventDefault(); dropzone.classList.add('drag'); }));
        ['dragleave','drop'].forEach(evt => dropzone.addEventListener(evt, e => { e.preventDefault(); if (evt === 'drop') handleNpsFiles(e.dataTransfer.files); dropzone.classList.remove('drag'); }));
      }

      function handleNpsFiles(fileList){
        const files = Array.from(fileList || []);
        if (!files.length) return;
        Promise.all(files.map(file => file.text().then(text => ({name:file.name, text})))).then(results => {
          const combined = results.map(r => `FILE: ${r.name}\n${r.text}`).join('\n\n');
          document.getElementById('npsDataInput').value = combined;
          state.npsDataText = combined;
          analyzeAndRenderNpsData();
        });
      }


      function getNpsDriverMap(){
        return (state.npsInsights && state.npsInsights.length ? state.npsInsights : analyzeNpsDriverText(state.npsDataText)).slice(0,5);
      }

      function claimMatchesDriver(claim, driver){
        const noteBlob = [claim.description, claim.concerns, claim.nextAction, ...normalizeActionItems(claim.actionItems || []).map(noteItemText), ...normalizeNoteList(claim.pinnedNotes || []).map(noteItemText), ...claim.steps.map(s => `${s.notes}`)].join(' ').toLowerCase();
        const keywordHit = (driver.keywords || []).some(k => noteBlob.includes(k));
        const itemHit = (driver.items || []).some(id => isItemChecked(claim, id));
        if (driver.label.toLowerCase().includes('payment') && claim.paymentDate) return true;
        return keywordHit || itemHit;
      }

      function improveFileNoteText(text){
        const replacements = [
          [/\binsured said\b/gi, 'the insured advised'],
          [/\bi said\b/gi, 'I explained'],
          [/\bprocess discussion:\b/gi, 'I explained the claim process and'],
          [/\bstatus update:\b/gi, 'I provided a status update and'],
          [/\bcoverage review:\b/gi, 'I reviewed coverage and'],
          [/\bgot\b/gi, 'received'],
          [/\bokay\b/gi, 'acceptable'],
          [/\bcan\'t\b/gi, 'cannot'],
          [/\bdidn\'t\b/gi, 'did not']
        ];
        let out = String(text || '')
          .replace(/\r/g, '')
          .replace(/[ \t]+/g, ' ')
          .replace(/\n{3,}/g, '\n\n')
          .trim();
        replacements.forEach(([pattern, rep]) => { out = out.replace(pattern, rep); });
        out = out
          .split(/\n\n+/)
          .map(p => p.trim())
          .filter(Boolean)
          .map(p => {
            p = p.replace(/\s+/g, ' ');
            p = p.charAt(0).toUpperCase() + p.slice(1);
            if (!/[.!?]$/.test(p)) p += '.';
            return p;
          })
          .join('\n\n');
        out = out.replace(/\bthe insured advised the insured\b/gi, 'the insured advised');
        return out;
      }

      function touchClaim(claim, historyText, addHistoryEntry = true){
        claim.updatedAt = new Date().toISOString();
        claim.metrics = computeMetrics(claim);
        claim.noteOutput = buildFileNote(claim);
        if (addHistoryEntry) claim.history.push({ ts: claim.updatedAt, source: 'user', text: historyText });
        saveState();
      }

      function bindOpenClaimCards(){
        document.querySelectorAll('[data-open-claim]').forEach(item => item.addEventListener('click', () => {
          state.activeClaimId = item.dataset.openClaim;
          state.activeTab = 'claims';
          render();
        }));
      }

      function clearIntake(){
        ['intakeInsured','intakeClaimNumber','intakePolicyNumber','intakePolicyType','intakeLossDate','intakeAssignmentDate','intakeContactDate','intakeInspectionDate','intakePhone','intakeEmail','intakeAddress','limitA','limitB','limitC','limitD'].forEach(id => document.getElementById(id).value = '');
        ['intakeDescription','intakeConcerns','intakeNextAction'].forEach(id => document.getElementById(id).value = '');
        document.getElementById('intakeStatus').value = 'Open';
        document.getElementById('intakeLossType').value = 'water';
        document.getElementById('intakeStarred').checked = false;
        document.getElementById('intakeFeatured').checked = false;
        document.getElementById('quickRefPreview').textContent = 'Fill out intake information and click Preview Sheet.';
        const notePrev = document.getElementById('initialReviewPreview'); if (notePrev) notePrev.value = 'Fill out intake information and click Preview Initial Review Note.';
      }

      function loadState(){
        try {
          const raw = localStorage.getItem(STORAGE_KEY);
          if (!raw) return null;
          return JSON.parse(raw);
        } catch { return null; }
      }

      function saveState(){
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
      }

      function loadShellUiState(){
        try { return JSON.parse(localStorage.getItem(SHELL_UI_KEY) || '{}'); } catch { return {}; }
      }

      function saveShellUiState(value){
        try { localStorage.setItem(SHELL_UI_KEY, JSON.stringify(value)); } catch {}
      }

      function getTopLevelToolCards(){
        return [
          ...document.querySelectorAll('section[data-page="main"] > .main-page-stack > .card'),
          ...document.querySelectorAll('section[data-page="main"] > .grid.g2 > .card'),
          ...document.querySelectorAll('section[data-page="hall"] > .card'),
          ...document.querySelectorAll('section[data-page="intake"] > .grid > .card'),
          ...document.querySelectorAll('section[data-page="claims"] > .claim-layout > aside.card'),
          ...document.querySelectorAll('section[data-page="customization"] .custom-layout > aside.card'),
          ...document.querySelectorAll('section[data-page="customization"] .custom-layout > .card'),
          ...document.querySelectorAll('section[data-page="manager"] > .grid.g2 > .card'),
          ...document.querySelectorAll('section[data-page="manager"] > .card'),
          ...document.querySelectorAll('section[data-page="manager"] > .grid.g2 + .card'),
          ...document.querySelectorAll('section[data-page="manager"] > .grid.g2 + .card + .grid.g2 > .card'),
          ...document.querySelectorAll('section[data-page="manager"] > .grid.g2 + .card + .grid.g2 + .grid.g2 > .card')
        ].filter((card, idx, arr) => arr.indexOf(card) === idx);
      }

      function applyToolCardShell(){
        const shellState = loadShellUiState();
        getTopLevelToolCards().forEach((card, idx) => {
          const header = card.querySelector(':scope > .card-header');
          if (!header) return;
          const page = card.closest('section[data-page]')?.dataset.page || 'page';
          const title = header.querySelector('.title')?.textContent?.trim() || `Card ${idx + 1}`;
          const shellId = `${page}::${idx}::${title}`;
          let btn = header.querySelector('[data-tool-collapse]');
          if (!btn){
            btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'btn btn-soft tool-collapse-btn';
            btn.dataset.toolCollapse = 'true';
            header.appendChild(btn);
          }
          const collapsed = Boolean(shellState[shellId]);
          Array.from(card.children).forEach(child => {
            if (child === header) return;
            child.style.display = collapsed ? 'none' : '';
          });
          card.classList.toggle('tool-collapsed', collapsed);
          btn.textContent = collapsed ? 'Show Tool' : 'Minimize';
          btn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
          btn.onclick = () => {
            const next = loadShellUiState();
            next[shellId] = !Boolean(next[shellId]);
            saveShellUiState(next);
            applyToolCardShell();
          };
        });
      }

      function applyTheme(theme){
        document.body.classList.toggle('dark', theme === 'dark');
        localStorage.setItem(THEME_KEY, theme);
      }

      function cryptoRandomId(){
        return 'c-' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
      }
      function todayISO(){ return new Date().toISOString().slice(0,10); }
      function formatDate(value){
        if (!value) return '—';
        const d = new Date(value + 'T00:00:00');
        if (Number.isNaN(d.getTime())) return value;
        return d.toLocaleDateString(undefined, { month:'short', day:'numeric', year:'numeric' });
      }
      function formatDateTime(value){
        const d = new Date(value);
        if (Number.isNaN(d.getTime())) return value;
        return d.toLocaleString(undefined, { month:'short', day:'numeric', year:'numeric', hour:'numeric', minute:'2-digit' });
      }
      function daysBetween(start, end){
        const a = new Date(start + 'T00:00:00');
        const b = new Date(end + 'T00:00:00');
        return Math.round((b - a) / 86400000);
      }
      function getLastName(name){
        const parts = (name || '').trim().split(/\s+/); return parts.length ? parts[parts.length - 1] : '';
      }
      function titleCase(v){ return (v || '').replace(/\b\w/g, x => x.toUpperCase()); }
      function clamp(n,min,max){ return Math.min(max, Math.max(min,n)); }
      function formatPhone(v){
        const digits = (v || '').replace(/\D/g,'');
        if (digits.length !== 10) return v;
        return `(${digits.slice(0,3)}) ${digits.slice(3,6)}-${digits.slice(6)}`;
      }
      function shortText(text,len){ return text.length > len ? text.slice(0, len - 1) + '…' : text; }
      function escapeHtml(value){
        return String(value ?? '')
          .replace(/&/g,'&amp;')
          .replace(/</g,'&lt;')
          .replace(/>/g,'&gt;')
          .replace(/"/g,'&quot;')
          .replace(/'/g,'&#39;');
      }
    })();
  
