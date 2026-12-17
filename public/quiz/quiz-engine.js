(function() {
  'use strict';

  var GHL_WEBHOOK_URL = '/api/pilot-lead';

  var DESTINATIONS = {
    male_new:       'https://offers.wittmerrejuvenationclinic.com/male-new-patient-intake-wrc',
    female_new:     'https://offers.wittmerrejuvenationclinic.com/female-new-patient-intake-wrc',
    transfer:       'https://links.wittmerrejuvenationclinic.com/fast-track-step-2',
    wellness:        '/wellness-consult/',
    wellness_male:   '/wellness-consult-for-men',
    wellness_female: '/wellness-consult-women/',
    male_faq:       'https://offers.wittmerrejuvenationclinic.com/wrc-new-patient-faqs',
    female_faq:     'https://offers.wittmerrejuvenationclinic.com/womens-wrc-new-patient-faqs'
  };

  function getABVariant() {
    var variant;
    try { variant = localStorage.getItem('wrc_quiz_ab_variant'); } catch(e) {}
    if (!variant) {
      variant = Math.random() < 0.5 ? 'A' : 'B';
      try { localStorage.setItem('wrc_quiz_ab_variant', variant); } catch(e) {}
    }
    return variant;
  }
  var AB_VARIANT = getABVariant();

  // ===== INBOUND TRACKING CAPTURE (Reddit/FB/Google click IDs + UTMs) =====
  // Captures click IDs from the landing URL, persists them in a parent-domain
  // cookie (shared across www/offers/links subdomains), and re-appends them to
  // every redirect + webhook so attribution survives the cross-domain journey.
  var WRC_TRACK_KEYS = ['rdt_cid','fbclid','gclid','utm_source','utm_medium','utm_campaign','utm_content','utm_term'];
  function wrcTrackingObj() {
    var qs = new URLSearchParams(window.location.search), out = {};
    WRC_TRACK_KEYS.forEach(function(k) {
      var v = qs.get(k);
      if (v) {
        try { document.cookie = k + '=' + encodeURIComponent(v) + ';path=/;domain=.wittmerrejuvenationclinic.com;max-age=7776000;SameSite=Lax'; } catch(e) {}
        out[k] = v;
      } else {
        var m = document.cookie.match(new RegExp('(?:^|; )' + k + '=([^;]*)'));
        if (m) out[k] = decodeURIComponent(m[1]);
      }
    });
    return out;
  }
  function wrcAppendTracking(params) {
    var t = wrcTrackingObj();
    Object.keys(t).forEach(function(k) { if (t[k]) params.set(k, t[k]); });
    return params;
  }
  function wrcAppendToUrl(url) {
    var t = wrcTrackingObj();
    var keys = Object.keys(t).filter(function(k) { return t[k]; });
    if (!keys.length) return url;
    var qs = keys.map(function(k) { return encodeURIComponent(k) + '=' + encodeURIComponent(t[k]); }).join('&');
    var hashIdx = url.indexOf('#'), hash = '', base = url;
    if (hashIdx !== -1) { hash = url.slice(hashIdx); base = url.slice(0, hashIdx); }
    base += (base.indexOf('?') === -1 ? '?' : '&') + qs;
    return base + hash;
  }
  wrcTrackingObj(); // capture on load so the cookie is set even before submit

  // ===== ADMIN DEBUG PANEL (only visible with ?wrc_debug=1) =====
  var WRC_DEBUG = new URLSearchParams(window.location.search).get('wrc_debug') === '1';
  var debugLog = [];
  var debugPanel = null;

  function initDebugPanel() {
    if (!WRC_DEBUG) return;
    var el = document.createElement('div');
    el.id = 'wrc-debug-panel';
    el.innerHTML = '<div id="wrc-debug-header"><span>WRC Quiz Debug</span><button id="wrc-debug-toggle">\u2014</button></div><div id="wrc-debug-body"></div>';
    el.style.cssText = 'position:fixed;bottom:0;right:0;width:420px;max-height:50vh;background:#1a1a2e;color:#e0e0e0;font-family:monospace;font-size:12px;z-index:999999;border-top-left-radius:8px;box-shadow:-4px -4px 20px rgba(0,0,0,0.4);overflow:hidden;';
    var hdr = el.querySelector('#wrc-debug-header');
    hdr.style.cssText = 'display:flex;justify-content:space-between;align-items:center;padding:8px 12px;background:#16213e;color:#3d9b6e;font-weight:bold;font-size:13px;cursor:pointer;';
    var btn = el.querySelector('#wrc-debug-toggle');
    btn.style.cssText = 'background:none;border:none;color:#3d9b6e;font-size:18px;cursor:pointer;font-family:monospace;';
    var body = el.querySelector('#wrc-debug-body');
    body.style.cssText = 'padding:8px 12px;overflow-y:auto;max-height:calc(50vh - 36px);';
    var minimized = false;
    hdr.addEventListener('click', function() {
      minimized = !minimized;
      body.style.display = minimized ? 'none' : 'block';
      btn.textContent = minimized ? '+' : '\u2014';
    });
    document.body.appendChild(el);
    debugPanel = body;
  }

  function debugEntry(label, data, color) {
    if (!WRC_DEBUG) return;
    var time = new Date().toLocaleTimeString();
    var entry = { time: time, label: label, data: data };
    debugLog.push(entry);
    if (debugPanel) {
      var row = document.createElement('div');
      row.style.cssText = 'margin-bottom:8px;padding-bottom:8px;border-bottom:1px solid #2a2a4a;';
      var headerDiv = document.createElement('div');
      headerDiv.style.cssText = 'color:' + (color || '#3d9b6e') + ';font-weight:bold;margin-bottom:4px;';
      headerDiv.textContent = '[' + time + '] ' + label;
      row.appendChild(headerDiv);
      if (data !== undefined && data !== null) {
        var pre = document.createElement('pre');
        pre.style.cssText = 'white-space:pre-wrap;word-break:break-all;color:#b0b0b0;margin:0;font-size:11px;max-height:120px;overflow-y:auto;';
        pre.textContent = typeof data === 'object' ? JSON.stringify(data, null, 2) : String(data);
        row.appendChild(pre);
      }
      debugPanel.appendChild(row);
      debugPanel.scrollTop = debugPanel.scrollHeight;
    }
  }

  if (WRC_DEBUG) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initDebugPanel);
    } else {
      initDebugPanel();
    }
  }

  var SYMPTOMS_MALE = [
    { value: 'fatigue',       label: 'Low energy / fatigue' },
    { value: 'libido',        label: 'Low sex drive' },
    { value: 'ed',            label: 'Erectile issues' },
    { value: 'muscle_loss',   label: 'Losing muscle / strength' },
    { value: 'weight_gain',   label: 'Gaining weight / belly fat' },
    { value: 'mood',          label: 'Irritability / brain fog' },
    { value: 'sleep',         label: 'Poor sleep / insomnia' },
    { value: 'recovery',      label: 'Slow gym recovery' },
    { value: 'motivation',    label: 'Loss of drive / motivation' },
    { value: 'joint_pain',    label: 'Joint pain / stiffness' }
  ];

  var SYMPTOMS_FEMALE = [
    { value: 'hot_flashes',   label: 'Hot flashes / night sweats' },
    { value: 'fatigue',       label: 'Low energy / fatigue' },
    { value: 'weight_gain',   label: "Weight gain that won't budge" },
    { value: 'mood_swings',   label: 'Mood swings / anxiety' },
    { value: 'sleep',         label: 'Poor sleep / insomnia' },
    { value: 'libido',        label: 'Low sex drive' },
    { value: 'brain_fog',     label: 'Brain fog / memory issues' },
    { value: 'hair_skin',     label: 'Hair thinning / skin changes' },
    { value: 'cycle',         label: 'Irregular cycles' },
    { value: 'joint_pain',    label: 'Joint pain / stiffness' }
  ];

  var CONCERN_ANSWERS = {
    male: {
      cost: {
        answer: "$117.97/month covers your testosterone, labs (2-3x/year), consultations, syringes, and shipping. No surprise fees. There's a one-time $297 startup fee that covers your initial bloodwork and first consultation. We accept HSA/FSA cards too. Most patients tell us it works out cheaper than the copay-plus-deductible game at traditional providers.",
        quote: "Based on other T clinics the cost and results are definitely worth it and very economical.",
        attr: "Brian Wupper"
      },
      safety: {
        answer: "Every protocol is guided by our hormone specialists with bloodwork monitoring 2-3x per year. We track your levels and adjust based on your labs and how you actually feel. This isn't guesswork \u2014 it's precision medicine with real oversight.",
        quote: "I learned way more about how I am internally than I ever did going to the Dr. I was very pleased on how thorough the explanation was of each and every line item on my Labs.",
        attr: "Andrew Searcy"
      },
      legitimacy: {
        answer: "We have 836+ Google reviews with a 96.5% five-star rating \u2014 real patients, real names. We're a licensed medical practice operating in all 50 states with board-certified providers. You can verify us, read our reviews, and talk to our team before committing to anything.",
        quote: "Wittmer Rejuvenation Clinic is friendly, down to earth, and super knowledgeable about TRT. They have provided me with expert guidance, and also confidence, in what was for me a really major and somewhat scary health decision.",
        attr: "ReflectionsOTL"
      },
      telemedicine: {
        answer: "We've treated thousands of patients nationwide via telemedicine. You'll get more one-on-one time with our hormone specialists than most in-person clinics offer \u2014 and our team is always a text away between appointments. Your labs are done locally at Quest, and medications ship to your door.",
        quote: "Very helpful and attentive to all the questions I ask via text messaging. It feels like they are looking after you.",
        attr: "James K"
      },
      commitment: {
        answer: "No contracts. You can pause or cancel anytime. Most patients stay because they feel better \u2014 not because they're locked in. We earn your loyalty every month with results and responsiveness.",
        quote: "They help work with you to optimize for your needs. I'm about 10 weeks in and we're still working on locking in dosages but regardless I feel so much better.",
        attr: "Joe Crawford"
      },
      unsure_need: {
        answer: "We treat symptoms, not just numbers. If you're experiencing fatigue, low libido, brain fog, or slow recovery \u2014 even with \"normal\" labs \u2014 we'll work with you to find answers. The first step is bloodwork, and there's zero obligation after that.",
        quote: "I had been having low T symptoms and felt ignored by my PCP. I was recommended Wittmer through a co-worker. And the results have been great.",
        attr: "Brian Wupper"
      }
    },
    female: {
      cost: {
        answer: "Most women start around $137-$165/month depending on your labs and symptoms. This includes your medications, follow-up labs (2-3x/year), and consultations. There's a one-time $297 startup fee that covers your initial bloodwork and first consultation. No surprise fees after that. We accept HSA/FSA cards too.",
        quote: "I looked into HRT before and was concerned about affordability \u2014 this was not the case with WRC. In 3 months, I was a brand new human being.",
        attr: "Natalya MacMorran"
      },
      safety: {
        answer: "This is one of the most common concerns we hear. The research on bioidentical hormone therapy has evolved significantly. During your consultation, your provider will review your health history and discuss the latest evidence so you can make an informed decision \u2014 never a rushed one.",
        quote: "The team of providers take time to listen to my symptoms and concerns. They do a great job of explaining why each hormone imbalance is causing symptoms and how the prescribed treatment will help.",
        attr: "Charlene Allen"
      },
      legitimacy: {
        answer: "We have 836+ Google reviews with a 96.5% five-star rating \u2014 real patients, real names. Unlike many clinics, we specialize in women's hormone optimization and our providers actually listen. Nearly half our patients are women.",
        quote: "In the short time that I have been under the watchful care of the Wittmer Rejuvenation Clinic my symptoms of perimenopause have been disappearing. They are specialists in hormones and that is what I have needed.",
        attr: "Monica Fuentes"
      },
      telemedicine: {
        answer: "We've treated thousands of women nationwide via telemedicine. You'll get more one-on-one time with our providers than most in-person clinics offer. Labs are done locally at Quest, and everything ships to your door.",
        quote: "Wittmer Rejuvenation Clinic has excellent communication and I feel I'm being heard. With today's lack of medical attention from our doctors, I feel I am well taken care of.",
        attr: "Tracy Pohlkamp"
      },
      commitment: {
        answer: "No contracts. You can pause or cancel anytime. Most patients stay because they feel better \u2014 not because they're locked in. We want to earn your trust, not trap you.",
        quote: "I've had such a positive experience with this company. The information they provide is straightforward, helpful, and easy to understand, which made the whole process much smoother.",
        attr: "Cami Byers"
      },
      unsure_need: {
        answer: "We hear this constantly. Many women come to us after being dismissed by their OB or primary care doctor who said everything was \"normal.\" We treat symptoms, not just numbers. The first step is bloodwork \u2014 zero obligation after that.",
        quote: "They listen to me when I explain my symptoms instead of just going off bloodwork. I'm a 50+ yo female. I recommend them to everyone I know who are having hormone imbalances.",
        attr: "Tim"
      }
    }
  };

  function populateConcernAnswers() {
    var gender = data.gender === 'female' ? 'female' : 'male';
    var answers = CONCERN_ANSWERS[gender];
    var concerns = ['cost', 'safety', 'legitimacy', 'telemedicine', 'commitment', 'unsure_need'];
    concerns.forEach(function(key) {
      var container = document.getElementById('expand-' + key);
      if (!container || container.dataset.populated) return;
      var a = answers[key];
      container.innerHTML =
        '<div class="concern-answer"><p>' + a.answer + '</p></div>' +
        '<div class="concern-quote"><p>\u201C' + a.quote + '\u201D</p><span class="cq-attr">\u2014 ' + a.attr + '</span></div>' +
        '<div class="concern-ctas">' +
          '<button class="concern-cta-ready" data-concern="' + key + '">That helps \u2014 I\'m ready to start \u2192</button>' +
          '<button class="concern-cta-talk" data-concern="' + key + '">I\'d rather talk to someone first</button>' +
        '</div>';
      container.dataset.populated = 'true';
    });
    bindConcernCTAs();
  }

  function bindConcernCTAs() {
    document.querySelectorAll('.concern-cta-ready').forEach(function(btn) {
      btn.onclick = function() {
        data.concern = this.dataset.concern;
        goTo('slide-6');
      };
    });
    document.querySelectorAll('.concern-cta-talk').forEach(function(btn) {
      btn.onclick = function() {
        data.concern = this.dataset.concern;
        data.wantsCall = true;
        debugEntry('Wants to talk \u2014 routing to contact form first', { concern: data.concern }, '#d4a84b');
        goTo('slide-6');
      };
    });
  }

  var currentSlide = 1;
  var navHistory = [1];
  var data = {
    gender: null, situation: null, symptoms: [], transfer_reasons: [],
    self_duration: null, duration: null, concern: null, wantsCall: false, entry: null,
    firstName: '', lastName: '', email: '', phone: '', smsConsent: false
  };
  var totalSteps = 6;
  var STORAGE_KEY = 'wrc_quiz_partial';
  var quizStartFired = false;

  function savePartialData() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        gender: data.gender, situation: data.situation, symptoms: data.symptoms,
        transfer_reasons: data.transfer_reasons, self_duration: data.self_duration,
        duration: data.duration, concern: data.concern, ab_variant: AB_VARIANT,
        last_slide: navHistory[navHistory.length - 1], timestamp: new Date().toISOString()
      }));
    } catch(e) {}
  }

  function fireQuizStartEvent() {
    // Disabled - no longer firing partial/incomplete webhooks to GHL
  }

  function clearPartialData() {
    try { localStorage.removeItem(STORAGE_KEY); } catch(e) {}
  }

  function updateProgress() {
    var stepNum = navHistory.length;
    var pct = Math.min((stepNum / totalSteps) * 100, 100);
    document.getElementById('progressFill').style.width = pct + '%';
    document.getElementById('progressStep').textContent = stepNum + ' of ' + totalSteps;
  }

  function showSlide(id) {
    document.querySelectorAll('.slide').forEach(function(s) {
      if (s.classList.contains('active')) s.classList.remove('active');
    });
    setTimeout(function() {
      var el = document.getElementById(id);
      if (el) {
        el.classList.add('active');
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 50);
  }

  function dlPush(eventName, extraData) {
    window.dataLayer = window.dataLayer || [];
    var obj = { event: eventName, quiz_gender: data.gender || '', quiz_situation: data.situation || '', quiz_entry: data.entry || '', quiz_ab_variant: AB_VARIANT };
    if (extraData) { for (var k in extraData) { obj[k] = extraData[k]; } }
    window.dataLayer.push(obj);
  }

  function goTo(slideId) {
    navHistory.push(slideId);
    showSlide(slideId);
    updateProgress();
    savePartialData();
    if (slideId === 'slide-5') populateConcernAnswers();
    if (slideId === 'slide-6') populateSlide6();

    console.log('%c[WRC Quiz] goTo: ' + slideId, 'color:#3d9b6e;font-weight:bold', JSON.parse(JSON.stringify(data)));
    debugEntry('Step: ' + slideId, data, '#3d9b6e');

    var slideEvents = {
      'slide-1': 'quiz_view',
      'slide-2': 'quiz_gender_selected',
      'slide-3-new': 'quiz_symptoms',
      'slide-3-transfer': 'quiz_transfer_reasons',
      'slide-3-self': 'quiz_self_manage',
      'slide-4': 'quiz_timeline',
      'slide-5': 'quiz_concerns',
      'slide-6': 'quiz_contact_form',
      'slide-transfer-form': 'quiz_transfer_contact',
      'slide-7': 'quiz_results'
    };
    if (slideEvents[slideId]) {
      dlPush(slideEvents[slideId], { quiz_step: slideId });
    }
  }

  function goBack() {
    if (navHistory.length <= 1) return;
    navHistory.pop();
    var prev = navHistory[navHistory.length - 1];
    var id = (typeof prev === 'number') ? ('slide-' + prev) : prev;
    showSlide(id);
    updateProgress();
  }
  window.goBack = goBack;

  // Slide 2: inject the "I don't feel like myself" tile as the first option.
  // Built here rather than in the markup because the Slide 2 HTML is not in an
  // Elementor widget and could not be located. Injecting from the engine means
  // one file to deploy instead of a hunt.
  //
  // MUST run before the option-tile click binding below, or the tile gets no
  // listener and clicking it does nothing.
  //
  // data-value="new" makes it route exactly like "I'm experiencing symptoms".
  // data-entry="unsure" is read only for reporting - see buildTags / quiz_entry.
  (function injectUnsureTile() {
    var grid = document.querySelector('.options-grid[data-field="situation"]');
    if (!grid || grid.querySelector('[data-entry="unsure"]')) return;
    var tile = document.createElement('div');
    tile.className = 'option-tile';
    tile.setAttribute('data-value', 'new');
    tile.setAttribute('data-entry', 'unsure');
    tile.innerHTML =
      '<div class="option-icon">&#128173;</div>' +
      '<div class="option-text">' +
        '<h4>I don\'t feel like myself</h4>' +
        '<p>Something has changed and I\'m not sure hormones are the cause</p>' +
      '</div>';
    grid.insertBefore(tile, grid.firstElementChild);
  })();

  document.querySelectorAll('.options-grid:not(#concern-grid)').forEach(function(grid) {
    grid.querySelectorAll('.option-tile').forEach(function(tile) {
      tile.addEventListener('click', function() {
        grid.querySelectorAll('.option-tile').forEach(function(t) { t.classList.remove('selected'); });
        this.classList.add('selected');
        var field = grid.dataset.field;
        var value = this.dataset.value;
        if (field) data[field] = value;
        // Slide 2 only. Lets a tile route as one situation while staying
        // distinguishable in reporting. Re-clicking a plain tile clears it.
        if (field === 'situation') data.entry = this.dataset.entry || null;
        var slide = this.closest('.slide');
        var btn = slide.querySelector('.btn-primary');
        if (btn) {
          btn.disabled = false;
          var b = btn;
          setTimeout(function() { b.click(); }, 400);
        }
      });
    });
  });

  document.getElementById('concern-grid').addEventListener('click', function(e) {
    var tile = e.target.closest('.concern-tile');
    if (!tile) return;
    if (e.target.closest('.concern-ctas')) return;
    var concern = tile.dataset.concern;
    if (concern === 'no_concerns') {
      data.concern = 'no_concerns';
      goTo('slide-6');
      return;
    }
    var wasExpanded = tile.classList.contains('expanded');
    document.querySelectorAll('.concern-tile.expanded').forEach(function(t) { t.classList.remove('expanded'); });
    if (!wasExpanded) {
      tile.classList.add('expanded');
      setTimeout(function() { tile.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, 100);
    }
  });

  document.querySelectorAll('.checkbox-grid').forEach(function(grid) {
    grid.querySelectorAll('.checkbox-tile').forEach(function(tile) {
      tile.addEventListener('click', function() {
        this.classList.toggle('selected');
        var field = grid.dataset.field;
        if (field) {
          data[field] = Array.from(grid.querySelectorAll('.checkbox-tile.selected')).map(function(t) { return t.dataset.value; });
        }
        var slide = this.closest('.slide');
        var btn = slide.querySelector('.btn-primary');
        if (btn) btn.disabled = grid.querySelectorAll('.checkbox-tile.selected').length === 0;
      });
    });
  });

  // Set by populateSlide6 so submitQuiz's loading text matches the path.
  var submitLoadingLabel = 'Preparing your results...';

  function populateSlide6() {
    var submitBtn = document.getElementById('btn-submit');
    var eyebrow = document.getElementById('s6-eyebrow');
    var headline = document.getElementById('s6-headline');
    var subtext = document.getElementById('s6-subtext');
    var pricingBox = document.getElementById('s6-pricing-context');
    var pricingText = document.getElementById('s6-pricing-text');
    var faqLink = document.getElementById('s6-faq-link');
    if (data.wantsCall) {
      eyebrow.textContent = "Let's get you some answers";
      headline.textContent = "Where should we send your info?";
      subtext.textContent = "On the next page, we'll walk you through answers to your questions \u2014 including pricing, what to expect, and the option to book a call with our team when you're ready.";
      pricingBox.style.display = 'none';
      submitBtn.innerHTML = 'Get My Answers \u2192';
      submitLoadingLabel = 'Getting your answers...';
    } else if (data.situation === 'new') {
      eyebrow.textContent = "You're almost there";
      headline.textContent = "Let's get you to the next step.";
      subtext.textContent = "Enter your info below so we can match you with a provider. On the next page, you'll be able to order your labs \u2014 results are typically back in 3-5 days. When those results are in, our team will get you scheduled with a hormone specialist to go over the results, talk about your symptoms, and answer any questions.";
      pricingBox.style.display = 'block';
      if (data.gender === 'female') {
        pricingText.innerHTML = '<strong>What to expect:</strong> $137.97\u2013$163.97/month (all-inclusive) + a one-time $297 startup for labs and your first consultation. No hidden fees. HSA/FSA accepted.';
        faqLink.innerHTML = 'Have questions first? <a href="' + DESTINATIONS.female_faq + '">Read our FAQs</a> or call/text our team.';
      } else {
        pricingText.innerHTML = '<strong>What to expect:</strong> $117.97/month (all-inclusive) + a one-time $297 startup for labs and your first consultation. No hidden fees. HSA/FSA accepted.';
        faqLink.innerHTML = 'Have questions first? <a href="' + DESTINATIONS.male_faq + '">Read our FAQs</a> or call/text our team.';
      }
      submitBtn.innerHTML = 'Continue to My Lab Order \u2192';
      submitLoadingLabel = 'Taking you to your lab order...';
    } else if (data.situation === 'self-managing') {
      eyebrow.textContent = "Let's get you set up";
      headline.textContent = "Ready for professional lab monitoring?";
      subtext.textContent = "Enter your info and we'll take you to the Patient Wellness Plan. Once you are enrolled we send your lab order to a Quest or LabCorp location near you, and your hormone specialist goes through the results with you.";
      pricingBox.style.display = 'block';
      submitBtn.innerHTML = 'See the Wellness Plan \u2192';
      submitLoadingLabel = 'Taking you to the plan...';
      pricingText.innerHTML = '<strong>Patient Wellness Plan:</strong> $149.97 every 90 days (about $50/month). Two lab panels and two consults a year, with text access to our staff in between. Monitoring only, no prescriptions. No contract and no cancellation fee.';
      faqLink.innerHTML = '';
    } else if (data.situation === 'exploring') {
      eyebrow.textContent = "No pressure";
      headline.textContent = "Want us to put together some info for you?";
      subtext.textContent = "We'll send you a personalized overview based on your answers \u2014 including pricing, what to expect, and answers to your questions.";
      pricingBox.style.display = 'none';
      submitBtn.innerHTML = 'See My Results \u2192';
      submitLoadingLabel = 'Preparing your results...';
    } else {
      eyebrow.textContent = "Almost there";
      headline.textContent = "Let's get your labs ordered.";
      subtext.textContent = "Enter your info below and our team will reach out to get you started.";
      pricingBox.style.display = 'none';
      submitBtn.innerHTML = 'See My Results \u2192';
      submitLoadingLabel = 'Preparing your results...';
    }

    // Variant B shows concerns AFTER this form, so the button advances rather
    // than submits. Don't name a destination it isn't going to yet.
    if (AB_VARIANT === 'B' && !data.concern && data.situation !== 'self-managing') {
      submitBtn.innerHTML = 'Continue \u2192';
    }
  }

  function populateSymptoms() {
    var grid = document.getElementById('symptom-grid');
    var list = data.gender === 'female' ? SYMPTOMS_FEMALE : SYMPTOMS_MALE;
    var headline = document.getElementById('symptom-headline');
    headline.textContent = 'What symptoms are you experiencing?';
    grid.innerHTML = list.map(function(s) {
      return '<div class="checkbox-tile" data-value="' + s.value + '"><div class="check-indicator">&#10003;</div>' + s.label + '</div>';
    }).join('');
    var validationEl = document.getElementById('symptomValidation');
    var validationShown = false;
    grid.querySelectorAll('.checkbox-tile').forEach(function(tile) {
      tile.addEventListener('click', function() {
        this.classList.toggle('selected');
        data.symptoms = Array.from(grid.querySelectorAll('.checkbox-tile.selected')).map(function(t) { return t.dataset.value; });
        document.getElementById('btn-next-3-new').disabled = data.symptoms.length === 0;
        if (data.symptoms.length > 0 && !validationShown) {
          validationShown = true;
          validationEl.classList.add('visible');
        }
        if (data.symptoms.length === 0) {
          validationEl.classList.remove('visible');
          validationShown = false;
        }
        if (data.symptoms.length > 0) {
          var msg = document.getElementById('symptomReassurance');
          var selectedLabels = Array.from(grid.querySelectorAll('.checkbox-tile.selected')).map(function(t) {
            return t.textContent.trim().toLowerCase();
          });
          var combo = '';
          if (selectedLabels.length === 1) {
            combo = selectedLabels[0];
          } else if (selectedLabels.length === 2) {
            combo = selectedLabels[0] + ' and ' + selectedLabels[1];
          } else {
            combo = selectedLabels.slice(0, -1).join(', ') + ', and ' + selectedLabels[selectedLabels.length - 1];
          }
          msg.innerHTML = '<strong>You\'re not imagining this.</strong> ' + combo.charAt(0).toUpperCase() + combo.slice(1) + ' together is one of the most common patterns we see. These symptoms are treatable, and thousands of patients came to us feeling the same way.';
        }
      });
    });
  }

  function buildDurationOptions(items) {
    return items.map(function(i) {
      return '<div class="option-tile" data-value="' + i.value + '"><div class="option-icon">' + i.icon + '</div><div class="option-text"><h4>' + i.title + '</h4></div></div>';
    }).join('');
  }

  function populateSlide4() {
    var opts = document.getElementById('s4-options');
    var headline = document.getElementById('s4-headline');
    var subtext = document.getElementById('s4-subtext');
    var eyebrow = document.getElementById('s4-eyebrow');

    if (data.situation === 'new' || data.situation === 'exploring') {
      eyebrow.textContent = 'Timeline';
      headline.textContent = 'How long have you been feeling this way?';
      subtext.textContent = 'This helps our providers understand how to approach your care.';
      opts.innerHTML = buildDurationOptions([
        { value: 'weeks', icon: '&#128197;', title: 'A few weeks' },
        { value: 'months', icon: '&#128197;', title: 'A few months' },
        { value: '6mo_1yr', icon: '&#128197;', title: '6 months to a year' },
        { value: '1yr_plus', icon: '&#128197;', title: 'Over a year' },
        { value: 'years', icon: '&#128197;', title: "Years \u2014 I've put this off too long" }
      ]);
    } else if (data.situation === 'transfer') {
      eyebrow.textContent = 'Urgency';
      headline.textContent = "How's your current medication supply?";
      subtext.textContent = "This helps us prioritize your transfer \u2014 we won't let you go without care.";
      opts.innerHTML = buildDurationOptions([
        { value: 'out', icon: '&#128680;', title: "I'm already out of medication" },
        { value: 'under_2wk', icon: '&#9888;&#65039;', title: 'Less than 2 weeks left' },
        { value: '2_4wk', icon: '&#128197;', title: '2-4 weeks of supply' },
        { value: '1mo_plus', icon: '&#9989;', title: 'More than a month \u2014 I have time' }
      ]);
    } else if (data.situation === 'self-managing') {
      eyebrow.textContent = 'Your health';
      headline.textContent = 'When did you last have bloodwork done?';
      subtext.textContent = 'Lab monitoring is the foundation of safe hormone use. We want to keep you healthy.';
      opts.innerHTML = buildDurationOptions([
        { value: 'never', icon: '&#10060;', title: 'Never' },
        { value: 'over_1yr', icon: '&#128197;', title: 'Over a year ago' },
        { value: '6_12mo', icon: '&#128197;', title: '6-12 months ago' },
        { value: 'under_6mo', icon: '&#9989;', title: 'Within the last 6 months' }
      ]);
    }

    opts.querySelectorAll('.option-tile').forEach(function(tile) {
      tile.addEventListener('click', function() {
        opts.querySelectorAll('.option-tile').forEach(function(t) { t.classList.remove('selected'); });
        this.classList.add('selected');
        data.duration = this.dataset.value;
        document.getElementById('btn-next-4').disabled = false;
        var b = document.getElementById('btn-next-4');
        setTimeout(function() { b.click(); }, 400);
      });
    });
  }

  function createBannerEl(bgColor, borderColor, textColor, iconCode, message) {
    var div = document.createElement('div');
    div.className = 'wrc-urgency-banner';
    div.setAttribute('data-bg', bgColor);
    div.setAttribute('data-border', borderColor);
    div.setAttribute('data-color', textColor);
    var p = document.createElement('p');
    p.innerHTML = iconCode + ' <strong>' + message.split('</strong>')[0].split('<strong>')[1] + '</strong>' + message.split('</strong>')[1];
    div.appendChild(p);
    return div;
  }

  function fireTransferWebhook(firstName, lastName, email) {
    var tags = ['Quiz Completed', 'Path: Transfer'];
    tags.push(data.gender === 'female' ? 'Gender: Female' : 'Gender: Male');
    if (data.duration === 'out' || data.duration === 'under_2wk') tags.push('URGENT - Low Supply');
    if (data.transfer_reasons.length > 0) tags.push('Transfer Reasons: ' + data.transfer_reasons.join(', '));
    tags.push('Quiz Variant: ' + AB_VARIANT);
    var payload = {
      source: 'Self-Selection Quiz - Transfer',
      tags: tags,
      customField: {
        quiz_gender: data.gender,
        quiz_situation: 'transfer',
        quiz_transfer_reasons: data.transfer_reasons.join(', '),
        quiz_duration: data.duration,
        quiz_ab_variant: AB_VARIANT
      }
    };
    var _trkT = wrcTrackingObj();
    for (var _tkT in _trkT) { payload.customField[_tkT] = _trkT[_tkT]; }
    if (firstName) payload.firstName = firstName;
    if (lastName) payload.lastName = lastName;
    if (email) payload.email = email;
    debugEntry('TRANSFER WEBHOOK', payload, '#d4a84b');
    debugEntry('TAGS', tags, '#d4a84b');
    try {
      fetch(GHL_WEBHOOK_URL, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }).then(function(r){ debugEntry('Transfer webhook response', 'Status: ' + r.status, r.status === 200 ? '#3d9b6e' : '#ef4444'); })
        .catch(function(err){ debugEntry('Transfer webhook ERROR', String(err), '#ef4444'); });
    } catch(e) {}
    dlPush('quiz_submit_transfer', { quiz_concern: 'none', quiz_transfer_reasons: data.transfer_reasons.join(', '), quiz_urgency: data.duration });
    clearPartialData();
  }

  function showTransferUrgencyBanner() {
    var banner = document.getElementById('transfer-urgency-banner');
    if (!banner) return;
    banner.innerHTML = '';
    if (data.duration === 'out') {
      var d = document.createElement('div');
      d.className = 'wrc-urgency-banner wrc-urgency-critical';
      d.innerHTML = '<p>&#128680; <strong>We see you\'re out of medication.</strong> We\'ll flag your transfer as priority and reach out within 24 hours.</p>';
      banner.appendChild(d);
    } else if (data.duration === 'under_2wk') {
      var d = document.createElement('div');
      d.className = 'wrc-urgency-banner wrc-urgency-warning';
      d.innerHTML = '<p>&#9888;&#65039; <strong>Running low?</strong> We prioritize transfer patients with limited supply. We\'ll work to get you set up before you run out.</p>';
      banner.appendChild(d);
    }
  }

  (function() {
    var tfn = document.getElementById('transferFirstName');
    var tln = document.getElementById('transferLastName');
    var tem = document.getElementById('transferEmail');
    var tbtn = document.getElementById('btn-transfer-submit');

    function checkTransferReady() {
      var fn = tfn.value.trim();
      var ln = tln.value.trim();
      var em = tem.value.trim();
      tbtn.disabled = !fn || !ln || !em;
    }
    tfn.addEventListener('input', checkTransferReady);
    tln.addEventListener('input', checkTransferReady);
    tem.addEventListener('input', checkTransferReady);

    function onTransferFocus() {
      if (window.wrcFireFormStart) window.wrcFireFormStart('transfer');
    }
    tfn.addEventListener('focus', onTransferFocus);
    tln.addEventListener('focus', onTransferFocus);
    tem.addEventListener('focus', onTransferFocus);

    tbtn.addEventListener('click', function() {
      var fn = tfn.value.trim();
      var ln = tln.value.trim();
      var em = tem.value.trim();
      var valid = true;
      tfn.classList.toggle('error', fn === '');
      tln.classList.toggle('error', ln === '');
      tem.classList.toggle('error', !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em));
      if (fn === '') valid = false;
      if (ln === '') valid = false;
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) valid = false;
      if (!valid) return;

      tbtn.disabled = true;
      tbtn.textContent = 'Redirecting...';
      fireTransferWebhook(fn, ln, em);

      var params = new URLSearchParams();
      params.set('first_name', fn);
      params.set('last_name', ln);
      params.set('email', em);
      wrcAppendTracking(params);

      setTimeout(function() {
        var transferUrl = DESTINATIONS.transfer + '?' + params.toString();
        debugEntry('REDIRECT (transfer)', transferUrl, '#7c3aed');
        window.location.href = transferUrl;
      }, 500);
    });
  })();

  document.getElementById('btn-next-1').addEventListener('click', function() {
    fireQuizStartEvent();
    goTo('slide-2');
  });

  document.getElementById('btn-next-2').addEventListener('click', function() {
    var sit = data.situation;
    if (sit === 'new') { totalSteps = 6; populateSymptoms(); goTo('slide-3-new'); }
    else if (sit === 'transfer') { totalSteps = 4; goTo('slide-3-transfer'); }
    else if (sit === 'self-managing') { totalSteps = 4; populateSlide4(); goTo('slide-4'); }
    else if (sit === 'exploring') { totalSteps = 5; populateSlide4(); goTo('slide-4'); }
    updateProgress();
  });

  document.getElementById('btn-next-3-new').addEventListener('click', function() { populateSlide4(); goTo('slide-4'); });
  document.getElementById('btn-next-3-transfer').addEventListener('click', function() { populateSlide4(); goTo('slide-4'); });
  document.getElementById('btn-next-3-self').addEventListener('click', function() { populateSlide4(); goTo('slide-4'); });

  document.getElementById('btn-next-4').addEventListener('click', function() {
    if (data.situation === 'transfer') {
      showTransferUrgencyBanner();
      goTo('slide-transfer-form');
      return;
    }
    // Self-managing skips concerns. The concern tiles are Managed Care framed
    // (CONCERN_ANSWERS quotes $117.97/mo + $297 startup + HSA/FSA) and the
    // wellness landing page carries its own 11 FAQs.
    if (data.situation === 'self-managing') { goTo('slide-6'); return; }
    if (AB_VARIANT === 'B') { goTo('slide-6'); } else { goTo('slide-5'); }
  });

  document.getElementById('btn-next-5').addEventListener('click', function() {
    if (AB_VARIANT === 'B') { submitQuiz(); } else { goTo('slide-6'); }
  });

  var formFields = ['firstName', 'lastName', 'email', 'phone'];
  var consentBox = document.getElementById('smsConsent');

  // quiz_form_start: fires once, on the first interaction with any contact
  // field. Without it there is no event between quiz_contact_form (the slide
  // rendering) and quiz_submit, so "saw the form and left" and "started
  // typing and gave up" are indistinguishable. Opposite problems.
  var formStartFired = false;
  function fireFormStart(formName) {
    if (formStartFired) return;
    formStartFired = true;
    dlPush('quiz_form_start', {
      quiz_step: formName === 'transfer' ? 'slide-transfer-form' : 'slide-6',
      quiz_form: formName
    });
    console.log('%c[WRC Quiz] quiz_form_start (' + formName + ')', 'color:#c77d2a;font-weight:bold');
    debugEntry('Form start: ' + formName, data, '#c77d2a');
  }
  window.wrcFireFormStart = fireFormStart;

  formFields.forEach(function(id) {
    document.getElementById(id).addEventListener('focus', function() { fireFormStart('main'); });
  });
  consentBox.addEventListener('focus', function() { fireFormStart('main'); });

  function validateForm() {
    var valid = true;
    var fn = document.getElementById('firstName');
    var ln = document.getElementById('lastName');
    var em = document.getElementById('email');
    var ph = document.getElementById('phone');
    fn.classList.toggle('error', fn.value.trim() === '');
    ln.classList.toggle('error', ln.value.trim() === '');
    em.classList.toggle('error', !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em.value));
    ph.classList.toggle('error', ph.value.replace(/\D/g,'').length < 10);
    if (fn.value.trim() === '' || ln.value.trim() === '') valid = false;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em.value)) valid = false;
    if (ph.value.replace(/\D/g,'').length < 10) valid = false;
    if (!consentBox.checked) valid = false;
    return valid;
  }

  function checkFormReady() {
    var fn = document.getElementById('firstName').value.trim();
    var ln = document.getElementById('lastName').value.trim();
    var em = document.getElementById('email').value.trim();
    var ph = document.getElementById('phone').value.trim();
    document.getElementById('btn-submit').disabled = !fn || !ln || !em || !ph || !consentBox.checked;
  }

  formFields.forEach(function(id) { document.getElementById(id).addEventListener('input', checkFormReady); });
  consentBox.addEventListener('change', checkFormReady);

  document.getElementById('phone').addEventListener('input', function() {
    var digits = this.value.replace(/\D/g, '').slice(0, 10);
    if (digits.length >= 7) { this.value = '(' + digits.slice(0,3) + ') ' + digits.slice(3,6) + '-' + digits.slice(6); }
    else if (digits.length >= 4) { this.value = '(' + digits.slice(0,3) + ') ' + digits.slice(3); }
  });

  document.getElementById('btn-submit').addEventListener('click', function() {
    if (!validateForm()) return;
    data.firstName = document.getElementById('firstName').value.trim();
    data.lastName = document.getElementById('lastName').value.trim();
    data.email = document.getElementById('email').value.trim();
    data.phone = document.getElementById('phone').value.trim();
    data.smsConsent = consentBox.checked;
    // Self-managing never sets a concern, so without this guard Variant B would
    // bounce them into slide-5 - the exact slide btn-next-4 skips for them.
    if (AB_VARIANT === 'B' && !data.concern && data.situation !== 'self-managing') { goTo('slide-5'); return; }
    submitQuiz();
  });

  function submitQuiz() {
    var btn = document.getElementById('btn-submit');
    var spinner = document.getElementById('submitSpinner');
    btn.disabled = true;
    btn.textContent = submitLoadingLabel;
    spinner.style.display = 'block';
    var tags = buildTags();
    var payload = {
      firstName: data.firstName, lastName: data.lastName, email: data.email, phone: data.phone,
      tags: tags,
      customField: {
        quiz_gender: data.gender, quiz_situation: data.situation,
        quiz_symptoms: data.symptoms.join(', '), quiz_transfer_reasons: data.transfer_reasons.join(', '),
        quiz_self_manage_duration: data.self_duration || '', quiz_duration: data.duration,
        quiz_concern: data.concern, quiz_recommended_path: getRecommendedPath(), quiz_entry: data.entry || '', quiz_ab_variant: AB_VARIANT
      },
      source: 'Self-Selection Quiz'
    };
    var _trkS = wrcTrackingObj();
    for (var _tkS in _trkS) { payload.customField[_tkS] = _trkS[_tkS]; }
    try {
      if (GHL_WEBHOOK_URL) {
        debugEntry('SUBMIT WEBHOOK', payload, '#d4a84b');
        debugEntry('TAGS', tags, '#d4a84b');
        fetch(GHL_WEBHOOK_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
          .then(function(r){ debugEntry('Webhook response', 'Status: ' + r.status, r.status === 200 ? '#3d9b6e' : '#ef4444'); })
          .catch(function(err){ debugEntry('Webhook ERROR', String(err), '#ef4444'); });
      }
    } catch (e) {}
    dlPush('quiz_submit', { quiz_concern: data.concern, quiz_symptoms: data.symptoms.join(', '), quiz_recommended_path: getRecommendedPath() });
    clearPartialData();

    if (data.wantsCall) {
      var faqUrl = wrcAppendToUrl(data.gender === 'female' ? DESTINATIONS.female_faq : DESTINATIONS.male_faq);
      debugEntry('REDIRECT (wants call)', faqUrl, '#7c3aed');
      dlPush('quiz_exit_wants_call', { quiz_concern: data.concern });
      setTimeout(function() { window.location.href = faqUrl; }, 500);
      return;
    }

    // Self-managing: skip the results page and go straight to the gender-matched
    // wellness landing page. That page has checkout, 11 FAQs, pricing and the
    // disqualifier, so an interstitial results page only added a step.
    if (data.situation === 'self-managing') {
      var wParams = new URLSearchParams();
      wParams.set('first_name', data.firstName);
      wParams.set('last_name', data.lastName);
      wParams.set('email', data.email);
      if (data.phone) wParams.set('phone', data.phone);
      wrcAppendTracking(wParams);
      setTimeout(function() {
        var wUrl = (DESTINATIONS[getRecommendedPath()] || DESTINATIONS.wellness) + '?' + wParams.toString();
        debugEntry('REDIRECT (wellness)', wUrl, '#7c3aed');
        window.location.href = wUrl;
      }, 500);
      return;
    }

    if (data.situation === 'new') {
      var params = new URLSearchParams();
      params.set('first_name', data.firstName);
      params.set('last_name', data.lastName);
      params.set('email', data.email);
      if (data.phone) params.set('phone', data.phone);
      wrcAppendTracking(params);
      setTimeout(function() {
        var redirectUrl;
        if (data.gender === 'female') {
          redirectUrl = 'https://offers.wittmerrejuvenationclinic.com/new-patient-initial-consult-w?' + params.toString();
        } else {
          redirectUrl = 'https://offers.wittmerrejuvenationclinic.com/new-patient-initial-consult-m?' + params.toString();
        }
        debugEntry('REDIRECT (new patient)', redirectUrl, '#7c3aed');
        window.location.href = redirectUrl;
      }, 500);
      return;
    }

    setTimeout(function() {
      spinner.style.display = 'none';
      renderResults();
      document.getElementById('progressWrapper').style.display = 'none';
      document.getElementById('persistentTrust').style.display = 'none';
      goTo('slide-7');
    }, 1200);
  }

  function buildTags() {
    var tags = ['Quiz Completed'];
    tags.push(data.gender === 'female' ? 'Gender: Female' : 'Gender: Male');
    if (data.situation === 'new') tags.push('Path: New Patient');
    else if (data.situation === 'transfer') {
      tags.push('Path: Transfer');
      if (data.duration === 'out' || data.duration === 'under_2wk') tags.push('URGENT - Low Supply');
    }
    else if (data.situation === 'self-managing') tags.push('Path: Wellness Program');
    else if (data.situation === 'exploring') tags.push('Path: Explorer');
    if (data.concern) tags.push('Concern: ' + data.concern);
    if (data.entry === 'unsure') tags.push('Entry: Unsure');
    if (data.wantsCall) tags.push('Quiz - Wants Call');
    tags.push('Quiz Variant: ' + AB_VARIANT);
    return tags;
  }

  function getRecommendedPath() {
    if (data.situation === 'transfer') return 'transfer';
    if (data.situation === 'self-managing') return data.gender === 'female' ? 'wellness_female' : (data.gender === 'male' ? 'wellness_male' : 'wellness');
    if (data.situation === 'new') return data.gender === 'female' ? 'female_new' : 'male_new';
    if (data.situation === 'exploring') return data.gender === 'female' ? 'female_faq' : 'male_faq';
    return 'male_faq';
  }

  function getDestinationURL() { return DESTINATIONS[getRecommendedPath()] || DESTINATIONS.male_faq; }
  function getReadyNowURL() { return data.gender === 'female' ? DESTINATIONS.female_new : DESTINATIONS.male_new; }

  function renderResults() {
    var container = document.getElementById('resultContent');
    var path = getRecommendedPath();
    var name = data.firstName;
    var url = wrcAppendToUrl(getDestinationURL());
    var results = {
      male_new: {
        badge: '&#10003; Your Personalized Path',
        title: name + ", you're a great fit for managed TRT.",
        description: "Based on your symptoms and timeline, you're exactly the type of patient we help every day. Our team will build a protocol around your labs, your goals, and how you actually feel \u2014 not just a number on a page.",
        features: ['$117.97/month all-inclusive \u2014 plus a one-time $297 startup for labs and your first consult', 'Bloodwork every 6 months to dial in your protocol', 'Direct text access to your care team for questions anytime', 'Medications shipped to your door nationwide'],
        cta: 'Start Your Application \u2192'
      },
      female_new: {
        badge: '&#10003; Your Personalized Path',
        title: name + ', we hear you \u2014 and we can help.',
        description: 'Too many women are told their symptoms are "just part of aging." They\'re not. Our team specializes in women\'s hormone optimization and will actually listen to what you\'re experiencing.',
        features: ['Perimenopause from $137.97/month, menopause from $163.97/month \u2014 plus a one-time $297 startup for labs and your first consult', 'Providers who specialize in female hormone balance', 'Bloodwork monitoring and protocol adjustments based on how you feel', 'Direct text access to your care team anytime'],
        cta: 'Start Your Application \u2192'
      },
      transfer: {
        badge: '&#9889; Fast-Track Transfer',
        title: name + ", we'll make sure you don't miss a beat.",
        description: "Switching clinics shouldn't mean gaps in your care. Our fast-track process gets you set up in 7-14 days, and if you have recent labs we can move even faster. No new consult fee. No bloodwork fee.",
        features: ['No consult fee and no bloodwork fee for transfer patients', 'We accept recent labs (within 6 months) \u2014 if yours are older, we cover the cost', 'Your new care team will text you back \u2014 reliably', 'Transparent monthly pricing: $117.97 (men) or $137.97-$163.97 (women)'],
        cta: 'Start My Transfer \u2192'
      },
      male_faq: {
        badge: '&#128214; Your Next Step',
        title: name + ', we put together some answers for you.',
        description: "No pressure. Explore what TRT actually looks like, what it costs, and how to know if it's right for you. When you're ready, we're here.",
        features: ["Transparent pricing \u2014 know exactly what you'd pay before you commit", 'Real patient stories from men who felt the same way you do now', 'What the process looks like from bloodwork to first shipment', 'Direct answers to the most common concerns about TRT'],
        cta: 'Read Our FAQs \u2192',
        showReadyNow: true
      },
      female_faq: {
        badge: '&#128214; Your Next Step',
        title: name + ', we put together some answers for you.',
        description: "No pressure. Learn what women's HRT looks like at our clinic, what it costs, and how we approach care differently from what you may have experienced before.",
        features: ["Transparent pricing \u2014 know exactly what you'd pay before you commit", 'Real patient stories from women who finally felt heard', 'What the process looks like from bloodwork to your first protocol', 'Direct answers to the most common concerns about HRT'],
        cta: 'Read Our FAQs \u2192',
        showReadyNow: true
      }
    };

    var r = results[path] || results[data.gender === 'female' ? 'female_faq' : 'male_faq'];
    var ctaHTML = '<a href="' + url + '" class="btn-cta">' + r.cta + '</a>';
    if (r.showReadyNow) {
      var readyURL = wrcAppendToUrl(getReadyNowURL());
      ctaHTML = '<a href="' + readyURL + '" class="btn-cta">I\'m Ready \u2014 Start My Application \u2192</a><a href="' + url + '" class="btn-cta-secondary">I need more info first \u2192</a>';
    }

    container.innerHTML = '<div class="result-badge">' + r.badge + '</div>' +
      '<h2 class="result-title">' + r.title + '</h2>' +
      '<p class="result-description">' + r.description + '</p>' +
      buildTayaHTML() +
      '<div class="result-features"><h4>What you get</h4>' +
      r.features.map(function(f) { return '<div class="feature-item"><div class="feature-check">&#10003;</div><p>' + f + '</p></div>'; }).join('') +
      '</div>' + ctaHTML +
      '<div class="trust-strip"><div class="trust-item"><div class="trust-num">836+</div><div class="trust-label">Google Reviews</div></div>' +
      '<div class="trust-item"><div class="trust-num">96.5%</div><div class="trust-label">5-Star Rating</div></div>' +
      '<div class="trust-item"><div class="trust-num">50</div><div class="trust-label">States Served</div></div></div>';
  }

  var TAYA_FAQS = {
    male: {
      cost: { q: 'How much does treatment cost?', a: '$117.97/month covers your testosterone, labs (2-3x/year), consultations, syringes, and shipping. There\'s a one-time $297 startup fee for your initial bloodwork and first consultation. No surprise fees after that.' },
      safety: { q: 'Is testosterone therapy safe?', a: "Every protocol is guided by our hormone specialists with bloodwork monitoring 2-3x per year. We track your levels and adjust based on your labs and how you actually feel. This isn't guesswork \u2014 it's precision medicine." },
      legitimacy: { q: 'How do I know WRC is a real, legitimate clinic?', a: "We have 836+ Google reviews with a 96.5% five-star rating \u2014 real patients, real names. We're a licensed medical practice operating in all 50 states with board-certified providers." },
      telemedicine: { q: 'Is telemedicine really as effective as in-person?', a: "Yes. We've treated thousands of patients nationwide via telemedicine. You'll get more one-on-one time with our hormone specialists than most in-person clinics offer \u2014 and our team is always a text away between appointments." },
      commitment: { q: 'Is this a lifetime commitment?', a: "No contracts. You can pause or cancel anytime. Most patients stay because they feel better \u2014 not because they're locked in." },
      unsure_need: { q: 'What if my labs come back "normal" but I still feel off?', a: "We treat symptoms, not just numbers. If you're experiencing fatigue, low libido, brain fog, or slow recovery \u2014 even with \"normal\" labs \u2014 we'll work with you to find answers." },
      labs: { q: 'Can I use recent bloodwork from another provider?', a: 'Sometimes. Labs must be from an accredited lab within the last 60 days. In most cases, outside labs aren\'t comprehensive enough, so we may need additional panels, which we will cover at our cost.' },
      timeline: { q: 'How long until I get my results?', a: 'Typically 7-14 days. Once your lab results are finalized, one of our staff will contact you with a scheduling link to book your consultation.' },
      insurance: { q: 'Do you accept health insurance or HSA/FSA cards?', a: 'We accept HSA/FSA cards as a form of payment. Our clinic does not submit medical forms to insurance companies. Our all-inclusive pricing often works out to less than a copay + deductible at a traditional provider.' }
    },
    female: {
      cost: { q: 'How much does treatment cost?', a: 'Most women start around $137-$165/month depending on your labs and symptoms. This includes your medications, follow-up labs (2-3x/year), and consultations. There\'s a one-time $297 startup fee for your initial bloodwork and first consultation. No surprise fees after that.' },
      safety: { q: 'Is hormone replacement therapy safe? What about cancer risk?', a: "This is one of the most common concerns we hear. The research on bioidentical hormone therapy has evolved significantly. During your consultation, your provider will review your health history and discuss the latest evidence so you can make an informed decision." },
      legitimacy: { q: 'How do I know WRC is a real, legitimate clinic?', a: "We have 836+ Google reviews with a 96.5% five-star rating \u2014 real patients, real names. Unlike many clinics, we specialize in women's hormone optimization and our providers actually listen." },
      telemedicine: { q: 'Is telemedicine really as effective as in-person care?', a: "Yes. We've treated thousands of women nationwide via telemedicine. You'll get more one-on-one time with our providers than most in-person clinics offer." },
      commitment: { q: 'Is this a lifetime commitment?', a: "No contracts. You can pause or cancel anytime. Most patients stay because they feel better \u2014 not because they're locked in." },
      unsure_need: { q: 'What if my doctor says my labs are "normal" but I still feel terrible?', a: "We hear this constantly. Many women come to us after being dismissed by their OB or primary care doctor. We treat symptoms, not just numbers." },
      testosterone: { q: 'Do you prescribe testosterone for women?', a: "Yes. Many clinics won't, but testosterone plays an important role in women's energy, libido, mood, and muscle maintenance. We'll review your labs and symptoms to determine if it's right for you." },
      periods: { q: 'What if I\'m still having periods? Can you still help?', a: "Absolutely. Many providers turn women away if they're still cycling, even if they're experiencing perimenopause symptoms. We don't. If you're having symptoms, we'll look at the full picture." },
      insurance: { q: 'Do you accept health insurance or HSA/FSA cards?', a: 'We accept HSA/FSA cards as a form of payment. Our clinic does not submit medical forms to insurance companies. Our all-inclusive pricing means no surprise bills.' }
    }
  };

  var TAYA_PRIORITY = {
    male: { cost: ['cost','insurance','commitment'], safety: ['safety','unsure_need','labs'], legitimacy: ['legitimacy','telemedicine','safety'], telemedicine: ['telemedicine','legitimacy','timeline'], commitment: ['commitment','cost','timeline'], unsure_need: ['unsure_need','labs','timeline'], no_concerns: ['timeline','labs','cost'] },
    female: { cost: ['cost','insurance','commitment'], safety: ['safety','testosterone','unsure_need'], legitimacy: ['legitimacy','telemedicine','safety'], telemedicine: ['telemedicine','legitimacy','periods'], commitment: ['commitment','cost','periods'], unsure_need: ['unsure_need','testosterone','periods'], no_concerns: ['testosterone','cost','periods'] }
  };

  var TAYA_QUOTES = {
    male: {
      cost: { text: "Based on other T clinics the cost and results are definitely worth it and very economical.", name: 'Brian Wupper' },
      safety: { text: "I learned way more about how I am internally than I ever did going to the Dr. I was very pleased on how thorough the explanation was of each and every line item on my Labs.", name: 'Andrew Searcy' },
      legitimacy: { text: "Wittmer Rejuvenation Clinic is friendly, down to earth, and super knowledgeable about TRT. They have provided me with expert guidance, and also confidence, in what was for me a really major and somewhat scary health decision.", name: 'ReflectionsOTL' },
      telemedicine: { text: "Very helpful and attentive to all the questions I ask via text messaging. It feels like they are looking after you.", name: 'James K' },
      commitment: { text: "They help work with you to optimize for your needs. I'm about 10 weeks in and we're still working on locking in dosages but regardless I feel so much better.", name: 'Joe Crawford' },
      unsure_need: { text: "I had been having low T symptoms and felt ignored by my PCP. I was recommended Wittmer through a co-worker. And the results have been great.", name: 'Brian Wupper' },
      no_concerns: { text: "Since starting TRT therapy with Wittmer I feel like a new man. They are super responsive and dialed everything in specifically to fit my needs and the price is fair. Worth every penny!", name: 'Rob Lombardi' }
    },
    female: {
      cost: { text: "I looked into HRT before and was concerned about affordability \u2014 this was not the case with WRC. In 3 months, I was a brand new human being.", name: 'Natalya MacMorran' },
      safety: { text: "The team of providers take time to listen to my symptoms and concerns. They do a great job of explaining why each hormone imbalance is causing symptoms and how the prescribed treatment will help.", name: 'Charlene Allen' },
      legitimacy: { text: "In the short time that I have been under the watchful care of the Wittmer Rejuvenation Clinic my symptoms of perimenopause have been disappearing. They are specialists in hormones and that is what I have needed.", name: 'Monica Fuentes' },
      telemedicine: { text: "Wittmer Rejuvenation Clinic has excellent communication and I feel I'm being heard. With today's lack of medical attention from our doctors, I feel I am well taken care of.", name: 'Tracy Pohlkamp' },
      commitment: { text: "I've had such a positive experience with this company. The information they provide is straightforward, helpful, and easy to understand, which made the whole process much smoother.", name: 'Cami Byers' },
      unsure_need: { text: "They listen to me when I explain my symptoms instead of just going off bloodwork. I recommend them to everyone I know who are having hormone imbalances.", name: 'Tim' },
      no_concerns: { text: "He's a very good listener and acknowledges that we, as patients, know our bodies and what's working and not working. I highly recommend Wittmer Rejuvenation Clinic.", name: 'Kristin D. Sadler' }
    }
  };

  function buildTayaHTML() {
    var gender = data.gender === 'female' ? 'female' : 'male';
    var concern = data.concern || 'no_concerns';
    var faqs = TAYA_FAQS[gender];
    var priority = TAYA_PRIORITY[gender][concern] || TAYA_PRIORITY[gender]['no_concerns'];
    var quote = TAYA_QUOTES[gender][concern] || TAYA_QUOTES[gender]['no_concerns'];
    var urgencyHTML = '';
    if (data.situation === 'transfer') {
      if (data.duration === 'out') {
        urgencyHTML = '<div class="wrc-urgency-banner wrc-urgency-critical"><p>&#128680; <strong>We see you\'re out of medication.</strong> We\'ll flag your transfer as priority. Start the process now and our team will reach out within 24 hours.</p></div>';
      } else if (data.duration === 'under_2wk') {
        urgencyHTML = '<div class="wrc-urgency-banner wrc-urgency-warning"><p>&#9888;&#65039; <strong>Running low?</strong> We prioritize transfer patients with limited supply. Start now and we\'ll work to get you set up before you run out.</p></div>';
      }
    }
    var accordionHTML = '';
    priority.forEach(function(key, i) {
      var faq = faqs[key];
      if (!faq) return;
      var isFirst = (i === 0);
      var highlightClass = isFirst ? ' highlighted open' : '';
      var badge = (isFirst && concern !== 'no_concerns') ? '<span class="taya-badge">Your question</span>' : '';
      accordionHTML += '<div class="taya-item' + highlightClass + '" onclick="this.classList.toggle(\'open\')"><div class="taya-q"><span>' + faq.q + badge + '</span><span class="taya-chevron">&#9660;</span></div><div class="taya-a"><p>' + faq.a + '</p></div></div>';
    });
    var quoteHTML = quote ? '<div class="taya-patient-quote"><p>\u201C' + quote.text + '\u201D</p><span class="quote-attr">\u2014 ' + quote.name + '</span></div>' : '';
    return urgencyHTML + quoteHTML + '<div class="taya-section"><div class="taya-section-label">&#128172; Answers to your questions</div>' + accordionHTML + '</div>';
  }

  updateProgress();

  // quiz_view has never fired: goTo('slide-1') is never called because slide-1 is
  // already active in the markup. That left the funnel with no top-of-funnel
  // denominator, so every completion rate was measured against quiz_gender_selected
  // - people who had already answered a question.
  //
  // Fired on viewport entry rather than page load on purpose. The quiz sits on the
  // homepage, so firing on load would count every homepage visitor and make the
  // denominator homepage traffic instead of quiz exposure.
  (function fireQuizView() {
    var card = document.getElementById('GetStarted');
    var fired = false;
    function send() {
      if (fired) return;
      fired = true;
      dlPush('quiz_view', { quiz_step: 'slide-1' });
      debugEntry('quiz_view fired (quiz entered viewport)', null, '#3d9b6e');
    }
    if (!card || !('IntersectionObserver' in window)) { send(); return; }
    var io = new IntersectionObserver(function(entries) {
      entries.forEach(function(e) {
        if (e.isIntersecting) { send(); io.disconnect(); }
      });
    }, { threshold: 0.25 });
    io.observe(card);
  })();

  var presetGender = new URLSearchParams(window.location.search).get('quiz_gender');
  if (presetGender === 'male' || presetGender === 'female') {
    data.gender = presetGender;
    document.getElementById('slide-1').classList.remove('active');
    goTo('slide-2');
    debugEntry('Gender pre-set from URL', presetGender, '#7c3aed');
  }
})();