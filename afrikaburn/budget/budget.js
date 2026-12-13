/* ================================================================
   AfrikaBurn 2027 cost calculator — pure cents math, fragment snapshot,
   store attribution, sharing, and zero-dependency ISO 18004 QR SVG.
   No accounts, no backend, no analytics, no personal data in links.
   ================================================================ */

(function (globalScope) {
  'use strict';

  /* ---------- Constants ---------- */
  const CANONICAL_URL = 'https://asterixorobelix.github.io/afrikaburn/budget/';
  const FRAGMENT_VERSION = '1';
  const MAX_PEOPLE = 999;
  const MAX_CENTS = 10000000000; // R100,000,000.00 (safe integer)

  const IOS_APP_ID = '6744274489';
  const IOS_PROVIDER_TOKEN = '119029210';
  const ANDROID_PACKAGE_ID = 'io.asterixorobelix.afrikaburn';

  const DEFAULT_BUDGET_ATTRIBUTION = Object.freeze({
    campaign: 'ab27_budget',
    source: 'afrikaburn_web',
    medium: 'budget',
  });

  const SHARED_BUDGET_ATTRIBUTION = Object.freeze({
    campaign: 'ab27_budget',
    source: 'budget_share',
    medium: 'share',
  });

  const SHARED_FIELDS = Object.freeze([
    Object.freeze({ key: 'transport', fragKey: 't', label: 'Shared return transport' }),
    Object.freeze({ key: 'campGear', fragKey: 'g', label: 'Shared camp gear' }),
    Object.freeze({ key: 'groceries', fragKey: 'f', label: 'Group groceries' }),
  ]);

  const PERSONAL_FIELDS = Object.freeze([
    Object.freeze({ key: 'ticket', label: 'Personal ticket' }),
    Object.freeze({ key: 'personalGear', label: 'Individual gear' }),
    Object.freeze({ key: 'campContribution', label: 'Camp contribution' }),
    Object.freeze({ key: 'otherPersonal', label: 'Other personal costs' }),
  ]);

  const ALL_MONEY_FIELDS = Object.freeze([...SHARED_FIELDS, ...PERSONAL_FIELDS]);
  const ALLOWED_FRAGMENT_KEYS = new Set(['v', 'p', 't', 'g', 'f']);

  /* ---------- Store Attribution ---------- */
  function resolveBudgetAttribution(search) {
    try {
      const params = new URLSearchParams(search || '');
      const rawCampaign = (params.get('utm_campaign') || '').trim().toLowerCase();
      const rawMedium = (params.get('utm_medium') || '').trim().toLowerCase();
      if (rawCampaign === 'ab27_budget' && rawMedium === 'share') {
        return SHARED_BUDGET_ATTRIBUTION;
      }
    } catch (_) {
      // Fall back to default attribution.
    }
    return DEFAULT_BUDGET_ATTRIBUTION;
  }

  function buildIosStoreUrl(attr) {
    const campaign = attr && attr.campaign ? attr.campaign : DEFAULT_BUDGET_ATTRIBUTION.campaign;
    return (
      `https://apps.apple.com/app/apple-store/id${IOS_APP_ID}` +
      `?pt=${IOS_PROVIDER_TOKEN}&ct=${campaign}&mt=8`
    );
  }

  function buildPlayStoreUrl(attr) {
    const resolved = attr || DEFAULT_BUDGET_ATTRIBUTION;
    const referrer =
      `utm_source=${resolved.source}&utm_medium=${resolved.medium}&utm_campaign=${resolved.campaign}`;
    return (
      `https://play.google.com/store/apps/details?id=${ANDROID_PACKAGE_ID}` +
      `&utm_source=${resolved.source}` +
      `&utm_campaign=${resolved.campaign}` +
      `&referrer=${encodeURIComponent(referrer)}`
    );
  }

  /* ---------- Parsing & Validation (Integer Cents Only) ---------- */
  function normalizeSpaces(raw) {
    return String(raw == null ? '' : raw).replace(/[\u00A0\u202F\u2009]/g, ' ').trim();
  }

  function parseHeadcount(raw) {
    const trimmed = normalizeSpaces(raw);
    if (trimmed === '') {
      return { status: 'empty', count: null, error: '' };
    }
    if (trimmed.startsWith('-')) {
      return { status: 'invalid', count: null, error: 'Enter at least 1 person.' };
    }
    if (!/^\d+$/.test(trimmed)) {
      return { status: 'invalid', count: null, error: 'Enter a whole number of 1 or more people.' };
    }
    const count = Number.parseInt(trimmed, 10);
    if (!Number.isSafeInteger(count) || count < 1) {
      return { status: 'invalid', count: null, error: 'Enter at least 1 person.' };
    }
    if (count > MAX_PEOPLE) {
      return { status: 'invalid', count: null, error: `Enter ${MAX_PEOPLE} people or fewer.` };
    }
    return { status: 'valid', count, error: '' };
  }

  function parseZarToCents(raw) {
    let trimmed = normalizeSpaces(raw);
    if (trimmed === '') {
      return { status: 'empty', cents: 0, error: '' };
    }

    // Allow optional leading currency symbol like "R 2,400" or "R2400".
    if (/^[Rr]\s*[-.\d]/.test(trimmed)) {
      trimmed = trimmed.slice(1).trim();
    }

    if (trimmed.includes('-')) {
      return {
        status: 'invalid',
        cents: 0,
        error: 'Enter R0 or more — negative amounts are not allowed.',
      };
    }

    let intStr = '';
    let fracStr = '';

    // 1. Standard dot-decimal (optional spaces or ",###" thousands grouping)
    const dotMatch = /^(?:(\d+|\d{1,3}(?:[ ,]\d{3})+)(?:\.(\d*))?|\.(\d+))$/.exec(trimmed);
    if (dotMatch) {
      if (dotMatch[3] !== undefined) {
        intStr = '0';
        fracStr = dotMatch[3];
      } else {
        intStr = dotMatch[1].replace(/[ ,]/g, '');
        fracStr = dotMatch[2] || '';
      }
    } else {
      // 2. Single comma decimal (South African / European decimal comma, 1-2 digits)
      const commaMatch = /^(\d+|\d{1,3}(?: \d{3})+),(\d{1,2})$/.exec(trimmed);
      if (commaMatch) {
        intStr = commaMatch[1].replace(/ /g, '');
        fracStr = commaMatch[2];
      } else {
        // Check if user typed >2 decimal digits with comma or dot for a tailored hint
        if (/^\d[\d ,]*[.,]\d{3,}$/.test(trimmed)) {
          return {
            status: 'invalid',
            cents: 0,
            error: 'Use up to 2 decimal places (cents), e.g. 1250.50.',
          };
        }
        return {
          status: 'invalid',
          cents: 0,
          error: 'Enter a valid rand amount, e.g. 2400 or 2400.50.',
        };
      }
    }

    if (fracStr.length > 2) {
      return {
        status: 'invalid',
        cents: 0,
        error: 'Use up to 2 decimal places (cents), e.g. 1250.50.',
      };
    }

    const normalizedFrac = fracStr.padEnd(2, '0');
    const rands = Number.parseInt(intStr, 10);
    const subCents = Number.parseInt(normalizedFrac, 10);
    if (!Number.isSafeInteger(rands) || rands > Math.floor(MAX_CENTS / 100)) {
      return {
        status: 'invalid',
        cents: 0,
        error: 'Enter an amount up to R100,000,000.',
      };
    }

    const cents = rands * 100 + subCents;
    if (!Number.isSafeInteger(cents) || cents > MAX_CENTS) {
      return {
        status: 'invalid',
        cents: 0,
        error: 'Enter an amount up to R100,000,000.',
      };
    }

    return { status: 'valid', cents, error: '' };
  }

  /* ---------- Formatting ---------- */
  function formatZar(cents, options) {
    const forceCents = Boolean(options && options.forceCents);
    const safeCents = Math.max(0, Math.round(Number(cents) || 0));
    const whole = Math.floor(safeCents / 100);
    const rem = safeCents % 100;
    const grouped = String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    if (rem === 0 && !forceCents) {
      return `R${grouped}`;
    }
    return `R${grouped}.${String(rem).padStart(2, '0')}`;
  }

  function formatCentsForInput(cents) {
    const safeCents = Math.max(0, Math.round(Number(cents) || 0));
    const whole = Math.floor(safeCents / 100);
    const rem = safeCents % 100;
    if (rem === 0) return String(whole);
    return `${whole}.${String(rem).padStart(2, '0')}`;
  }

  function pluralPeople(count) {
    return count === 1 ? '1 person' : `${count} people`;
  }

  /* ---------- Integer-Cent Split & Calculation ---------- */
  function splitCentsEvenly(totalCents, people) {
    const baseCents = Math.floor(totalCents / people);
    const remainderCents = totalCents % people;
    // Exact integer half-up rounding: floor((2 * total + people) / (2 * people))
    const roundedCents = Math.floor((totalCents * 2 + people) / (2 * people));
    const highCount = remainderCents;
    const lowCount = people - remainderCents;
    return {
      totalCents,
      people,
      baseCents,
      ceilCents: remainderCents > 0 ? baseCents + 1 : baseCents,
      roundedCents,
      remainderCents,
      isExact: remainderCents === 0,
      highCount,
      lowCount,
    };
  }

  function describeUnevenSplit(split) {
    if (!split || split.isExact) return '';
    const highPart = `${pluralPeople(split.highCount)} ${split.highCount === 1 ? 'pays' : 'pay'} ${formatZar(split.ceilCents, { forceCents: true })}`;
    const lowPart = `${pluralPeople(split.lowCount)} ${split.lowCount === 1 ? 'pays' : 'pay'} ${formatZar(split.baseCents, { forceCents: true })}`;
    return `Uneven cents: ${highPart}, ${lowPart} (covers ${formatZar(split.totalCents, { forceCents: true })} exactly).`;
  }

  function computeEstimate(rawInputs) {
    const inputs = rawInputs || {};
    const peopleParsed = parseHeadcount(inputs.people);

    const parsedFields = {};
    let sharedTotalCents = 0;
    let personalTotalCents = 0;
    const omittedShared = [];
    const omittedPersonal = [];
    const invalidShared = [];
    const invalidPersonal = [];
    let validSharedCount = 0;

    for (const field of SHARED_FIELDS) {
      const res = parseZarToCents(inputs[field.key]);
      parsedFields[field.key] = res;
      if (res.status === 'valid') {
        sharedTotalCents += res.cents;
        validSharedCount += 1;
      } else if (res.status === 'empty') {
        omittedShared.push(field.label);
      } else {
        invalidShared.push({ key: field.key, label: field.label, error: res.error });
      }
    }

    for (const field of PERSONAL_FIELDS) {
      const res = parseZarToCents(inputs[field.key]);
      parsedFields[field.key] = res;
      if (res.status === 'valid') {
        personalTotalCents += res.cents;
      } else if (res.status === 'empty') {
        omittedPersonal.push(field.label);
      } else {
        invalidPersonal.push({ key: field.key, label: field.label, error: res.error });
      }
    }

    const hasSharedErrors = peopleParsed.status === 'invalid' || invalidShared.length > 0;
    const hasPersonalErrors = invalidPersonal.length > 0;
    const hasAnyErrors = hasSharedErrors || hasPersonalErrors;

    const omittedAll = [];
    if (peopleParsed.status === 'empty') omittedAll.push('People in group');
    omittedAll.push(...omittedShared, ...omittedPersonal);

    const hasValidPeople = peopleParsed.status === 'valid';
    const canComputeSharedSplit = hasValidPeople && invalidShared.length === 0;
    const canComputeUserTotal = canComputeSharedSplit && !hasPersonalErrors;

    let currentSplit = null;
    let plusOneSplit = null;
    let plusOneSavingsCents = null;
    let userTotalCents = null;
    let userTotalWithPlusOneCents = null;

    if (canComputeSharedSplit) {
      currentSplit = splitCentsEvenly(sharedTotalCents, peopleParsed.count);
      if (peopleParsed.count < MAX_PEOPLE) {
        plusOneSplit = splitCentsEvenly(sharedTotalCents, peopleParsed.count + 1);
        plusOneSavingsCents = currentSplit.roundedCents - plusOneSplit.roundedCents;
      }
      if (canComputeUserTotal) {
        userTotalCents = currentSplit.roundedCents + personalTotalCents;
        if (plusOneSplit) {
          userTotalWithPlusOneCents = plusOneSplit.roundedCents + personalTotalCents;
        }
      }
    }

    const canShare =
      hasValidPeople &&
      invalidShared.length === 0 &&
      validSharedCount > 0;

    return {
      people: peopleParsed,
      fields: parsedFields,
      sharedTotalCents: invalidShared.length === 0 ? sharedTotalCents : null,
      personalTotalCents: !hasPersonalErrors ? personalTotalCents : null,
      currentSplit,
      plusOneSplit,
      plusOneSavingsCents,
      userTotalCents,
      userTotalWithPlusOneCents,
      omittedShared,
      omittedPersonal,
      omittedAll,
      invalidShared,
      invalidPersonal,
      hasSharedErrors,
      hasPersonalErrors,
      hasAnyErrors,
      isComplete: !hasAnyErrors && omittedAll.length === 0,
      validSharedCount,
      canShare,
    };
  }

  /* ---------- URL Fragment Snapshot (Shared Numeric Inputs Only) ---------- */
  function buildShareFragment(estimate) {
    if (!estimate || !estimate.canShare || estimate.people.status !== 'valid') {
      return '';
    }
    const parts = [`v=${FRAGMENT_VERSION}`, `p=${estimate.people.count}`];
    for (const field of SHARED_FIELDS) {
      const parsed = estimate.fields[field.key];
      if (parsed && parsed.status === 'valid') {
        parts.push(`${field.fragKey}=${parsed.cents}`);
      }
    }
    return `#${parts.join('&')}`;
  }

  function buildShareUrl(estimate) {
    const fragment = buildShareFragment(estimate);
    if (!fragment) return CANONICAL_URL;
    return (
      `${CANONICAL_URL}?utm_source=${SHARED_BUDGET_ATTRIBUTION.source}` +
      `&utm_medium=${SHARED_BUDGET_ATTRIBUTION.medium}` +
      `&utm_campaign=${SHARED_BUDGET_ATTRIBUTION.campaign}` +
      fragment
    );
  }

  function parseShareFragment(rawHash) {
    const hash = String(rawHash == null ? '' : rawHash).trim();
    if (!hash || hash === '#') {
      return { status: 'empty', data: null };
    }

    const body = hash.startsWith('#') ? hash.slice(1) : hash;
    if (!body) {
      return { status: 'empty', data: null };
    }

    // Ignore harmless in-page section anchors (e.g. #calculator, #packing) without warning.
    if (/^[a-zA-Z][a-zA-Z0-9_-]*$/.test(body) && !body.includes('=')) {
      return { status: 'anchor', data: null };
    }

    const pairs = body.split('&');
    const seen = new Set();
    const values = Object.create(null);

    for (const pair of pairs) {
      if (!pair) return { status: 'malformed', data: null };
      const eqIdx = pair.indexOf('=');
      if (eqIdx <= 0 || eqIdx !== pair.lastIndexOf('=')) {
        return { status: 'malformed', data: null };
      }
      const key = pair.slice(0, eqIdx);
      const val = pair.slice(eqIdx + 1);

      if (!ALLOWED_FRAGMENT_KEYS.has(key) || seen.has(key)) {
        return { status: 'malformed', data: null };
      }
      seen.add(key);
      values[key] = val;
    }

    if (values.v !== FRAGMENT_VERSION) {
      return { status: 'malformed', data: null };
    }

    if (!values.p || !/^[1-9]\d{0,2}$/.test(values.p)) {
      return { status: 'malformed', data: null };
    }
    const people = Number.parseInt(values.p, 10);
    if (people < 1 || people > MAX_PEOPLE) {
      return { status: 'malformed', data: null };
    }

    const shared = {};
    let sharedPresent = 0;

    for (const field of SHARED_FIELDS) {
      if (Object.prototype.hasOwnProperty.call(values, field.fragKey)) {
        const rawVal = values[field.fragKey];
        if (!/^(?:0|[1-9]\d{0,10})$/.test(rawVal)) {
          return { status: 'malformed', data: null };
        }
        const cents = Number.parseInt(rawVal, 10);
        if (!Number.isSafeInteger(cents) || cents < 0 || cents > MAX_CENTS) {
          return { status: 'malformed', data: null };
        }
        shared[field.key] = cents;
        sharedPresent += 1;
      }
    }

    if (sharedPresent === 0) {
      return { status: 'malformed', data: null };
    }

    return {
      status: 'valid',
      data: {
        people,
        shared,
      },
    };
  }

  /* ---------- Plain-Text Share Message (Personal Spending Strictly Omitted) ---------- */
  function buildShareMessage(estimate) {
    if (!estimate || !estimate.canShare || !estimate.currentSplit) {
      return '';
    }
    const shareUrl = buildShareUrl(estimate);
    const people = estimate.people.count;
    const lines = [
      `AfrikaBurn 2027 shared cost estimate (${pluralPeople(people)})`,
      '',
    ];

    for (const field of SHARED_FIELDS) {
      const parsed = estimate.fields[field.key];
      if (parsed.status === 'valid') {
        lines.push(`• ${field.label}: ${formatZar(parsed.cents)}`);
      } else {
        lines.push(`• ${field.label}: not entered`);
      }
    }

    lines.push('');
    lines.push(`Shared total: ${formatZar(estimate.sharedTotalCents)}`);
    lines.push(`Equal share (${pluralPeople(people)}): ${formatZar(estimate.currentSplit.roundedCents)} each`);

    if (!estimate.currentSplit.isExact) {
      lines.push(describeUnevenSplit(estimate.currentSplit));
    }

    if (estimate.plusOneSplit) {
      const savingPhrase =
        estimate.sharedTotalCents > 0 && estimate.plusOneSavingsCents === 0
          ? 'saves less than R0.01 each'
          : `saves ${formatZar(estimate.plusOneSavingsCents)} each`;
      lines.push(
        `With ${pluralPeople(people + 1)} (+1 at same total): ` +
        `${formatZar(estimate.plusOneSplit.roundedCents)} each ` +
        `(${savingPhrase})`
      );
      if (!estimate.plusOneSplit.isExact) {
        lines.push(`  ${describeUnevenSplit(estimate.plusOneSplit)}`);
      }
    }

    if (estimate.omittedShared.length > 0) {
      lines.push(`Note: ${estimate.omittedShared.join(', ')} left blank.`);
    }

    lines.push('');
    lines.push('Snapshot only (personal costs excluded). Change numbers for your group:');
    lines.push(shareUrl);

    return lines.join('\n');
  }

  /* ---------- Zero-Dependency ISO/IEC 18004 QR Code Generator (Byte Mode, ECC M, v1–v12) ---------- */
  const QR_M_SPECS = Object.freeze([
    null,
    // [totalCodewords, ecPerBlock, g1Blocks, g1Data, g2Blocks, g2Data, alignCenters]
    [26, 10, 1, 16, 0, 0, []],                  // v1  (21x21, max 14 bytes)
    [44, 16, 1, 28, 0, 0, [6, 18]],             // v2  (25x25, max 26 bytes)
    [70, 26, 1, 44, 0, 0, [6, 22]],             // v3  (29x29, max 42 bytes)
    [100, 18, 2, 32, 0, 0, [6, 26]],            // v4  (33x33, max 62 bytes)
    [134, 24, 2, 43, 0, 0, [6, 30]],            // v5  (37x37, max 84 bytes)
    [172, 16, 4, 27, 0, 0, [6, 34]],            // v6  (41x41, max 106 bytes)
    [196, 18, 4, 31, 0, 0, [6, 22, 38]],        // v7  (45x45, max 122 bytes)
    [242, 22, 2, 38, 2, 39, [6, 24, 42]],       // v8  (49x49, max 152 bytes)
    [292, 22, 3, 36, 2, 37, [6, 26, 46]],       // v9  (53x53, max 180 bytes)
    [346, 26, 4, 43, 1, 44, [6, 28, 50]],       // v10 (57x57, max 213 bytes)
    [404, 30, 1, 50, 4, 51, [6, 30, 54]],       // v11 (61x61, max 251 bytes)
    [466, 22, 6, 36, 2, 37, [6, 32, 58]],       // v12 (65x65, max 287 bytes)
  ]);

  const GF_EXP = new Uint8Array(512);
  const GF_LOG = new Uint8Array(256);
  (function initGalois() {
    let x = 1;
    for (let i = 0; i < 255; i += 1) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i += 1) {
      GF_EXP[i] = GF_EXP[i - 255];
    }
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  function rsGeneratorPoly(degree) {
    let poly = new Uint8Array([1]);
    for (let i = 0; i < degree; i += 1) {
      const next = new Uint8Array(poly.length + 1);
      const factor = GF_EXP[i];
      for (let j = 0; j < poly.length; j += 1) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsComputeRemainder(data, ecCount) {
    const gen = rsGeneratorPoly(ecCount);
    const rem = new Uint8Array(ecCount);
    for (let i = 0; i < data.length; i += 1) {
      const factor = data[i] ^ rem[0];
      rem.copyWithin(0, 1);
      rem[ecCount - 1] = 0;
      if (factor !== 0) {
        for (let j = 0; j < ecCount; j += 1) {
          rem[j] ^= gfMul(gen[j + 1], factor);
        }
      }
    }
    return rem;
  }

  function toUtf8Bytes(str) {
    if (typeof TextEncoder !== 'undefined') {
      return Array.from(new TextEncoder().encode(str));
    }
    const bytes = [];
    for (let i = 0; i < str.length; i += 1) {
      const code = str.charCodeAt(i);
      if (code < 0x80) bytes.push(code);
      else if (code < 0x800) bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
      else bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    }
    return bytes;
  }

  function createQrMatrix(text) {
    const bytes = toUtf8Bytes(String(text));
    let version = 0;
    for (let v = 1; v < QR_M_SPECS.length; v += 1) {
      const spec = QR_M_SPECS[v];
      const dataCapBytes = spec[2] * spec[3] + spec[4] * spec[5];
      const countBits = v <= 9 ? 8 : 16;
      const neededBits = 4 + countBits + bytes.length * 8;
      if (neededBits <= dataCapBytes * 8) {
        version = v;
        break;
      }
    }
    if (version === 0) {
      throw new Error('QR payload exceeds supported version 12 capacity.');
    }

    const spec = QR_M_SPECS[version];
    const ecPerBlock = spec[1];
    const g1Blocks = spec[2];
    const g1Data = spec[3];
    const g2Blocks = spec[4];
    const g2Data = spec[5];
    const alignCenters = spec[6];
    const totalDataCodewords = g1Blocks * g1Data + g2Blocks * g2Data;

    // 1. Build data bit stream (Byte mode = 0100)
    const bits = [];
    function pushBits(val, len) {
      for (let i = len - 1; i >= 0; i -= 1) {
        bits.push((val >>> i) & 1);
      }
    }

    pushBits(0b0100, 4);
    pushBits(bytes.length, version <= 9 ? 8 : 16);
    for (let i = 0; i < bytes.length; i += 1) {
      pushBits(bytes[i], 8);
    }

    const maxBits = totalDataCodewords * 8;
    const termLen = Math.min(4, maxBits - bits.length);
    for (let i = 0; i < termLen; i += 1) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);

    const dataCodewords = [];
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j += 1) b = (b << 1) | bits[i + j];
      dataCodewords.push(b);
    }
    let padToggle = 0;
    while (dataCodewords.length < totalDataCodewords) {
      dataCodewords.push(padToggle === 0 ? 0xec : 0x11);
      padToggle ^= 1;
    }

    // 2. Split into RS blocks and interleave
    const dataBlocks = [];
    const ecBlocks = [];
    let offset = 0;
    for (let i = 0; i < g1Blocks; i += 1) {
      const slice = dataCodewords.slice(offset, offset + g1Data);
      offset += g1Data;
      dataBlocks.push(slice);
      ecBlocks.push(rsComputeRemainder(slice, ecPerBlock));
    }
    for (let i = 0; i < g2Blocks; i += 1) {
      const slice = dataCodewords.slice(offset, offset + g2Data);
      offset += g2Data;
      dataBlocks.push(slice);
      ecBlocks.push(rsComputeRemainder(slice, ecPerBlock));
    }

    const finalCodewords = [];
    const maxDataBlockLen = Math.max(g1Data, g2Data);
    for (let i = 0; i < maxDataBlockLen; i += 1) {
      for (let b = 0; b < dataBlocks.length; b += 1) {
        if (i < dataBlocks[b].length) finalCodewords.push(dataBlocks[b][i]);
      }
    }
    for (let i = 0; i < ecPerBlock; i += 1) {
      for (let b = 0; b < ecBlocks.length; b += 1) {
        finalCodewords.push(ecBlocks[b][i]);
      }
    }

    // 3. Matrix initialization & function patterns
    const size = version * 4 + 17;
    const modules = Array.from({ length: size }, () => new Uint8Array(size));
    const isFunction = Array.from({ length: size }, () => new Uint8Array(size));

    function setFn(r, c, dark) {
      if (r < 0 || r >= size || c < 0 || c >= size) return;
      modules[r][c] = dark ? 1 : 0;
      isFunction[r][c] = 1;
    }

    function drawFinder(top, left) {
      for (let dr = -1; dr <= 7; dr += 1) {
        for (let dc = -1; dc <= 7; dc += 1) {
          const r = top + dr;
          const c = left + dc;
          if (r < 0 || r >= size || c < 0 || c >= size) continue;
          const dist = Math.max(Math.abs(dr - 3), Math.abs(dc - 3));
          setFn(r, c, dist !== 2 && dist !== 4);
        }
      }
    }

    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Timing patterns
    for (let i = 8; i < size - 8; i += 1) {
      const dark = i % 2 === 0;
      setFn(6, i, dark);
      setFn(i, 6, dark);
    }

    // Alignment patterns
    for (let i = 0; i < alignCenters.length; i += 1) {
      for (let j = 0; j < alignCenters.length; j += 1) {
        const cr = alignCenters[i];
        const cc = alignCenters[j];
        if (
          (i === 0 && j === 0) ||
          (i === 0 && j === alignCenters.length - 1) ||
          (i === alignCenters.length - 1 && j === 0)
        ) {
          continue;
        }
        for (let dr = -2; dr <= 2; dr += 1) {
          for (let dc = -2; dc <= 2; dc += 1) {
            const dist = Math.max(Math.abs(dr), Math.abs(dc));
            setFn(cr + dr, cc + dc, dist !== 1);
          }
        }
      }
    }

    // Reserve format info areas + dark module
    for (let i = 0; i <= 8; i += 1) {
      if (i !== 6) {
        setFn(8, i, false);
        setFn(i, 8, false);
      }
    }
    for (let i = 0; i < 8; i += 1) {
      setFn(8, size - 1 - i, false);
    }
    for (let i = 0; i < 7; i += 1) {
      setFn(size - 1 - i, 8, false);
    }
    setFn(size - 8, 8, true); // Dark module

    // Version information for v >= 7
    if (version >= 7) {
      let rem = version;
      for (let i = 0; i < 12; i += 1) {
        rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
      }
      const verBits = (version << 12) | rem;
      for (let i = 0; i < 18; i += 1) {
        const bit = ((verBits >>> i) & 1) !== 0;
        const a = size - 11 + (i % 3);
        const b = Math.floor(i / 3);
        setFn(a, b, bit);
        setFn(b, a, bit);
      }
    }

    // 4. Place data bits in upward/downward zigzag
    let bitIdx = 0;
    const totalBits = finalCodewords.length * 8;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      const upward = ((right + 1) & 2) === 0;
      for (let vert = 0; vert < size; vert += 1) {
        const r = upward ? size - 1 - vert : vert;
        for (let j = 0; j < 2; j += 1) {
          const c = right - j;
          if (!isFunction[r][c]) {
            let dark = 0;
            if (bitIdx < totalBits) {
              dark = (finalCodewords[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1;
              bitIdx += 1;
            }
            modules[r][c] = dark;
          }
        }
      }
    }

    // 5. Format info & mask selection (ECC Level M = indicator 00)
    function computeFormatBits(mask) {
      const data = (0b00 << 3) | mask;
      let rem = data;
      for (let i = 0; i < 10; i += 1) {
        rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
      }
      return ((data << 10) | rem) ^ 0x5412;
    }

    function applyFormat(grid, mask) {
      const fb = computeFormatBits(mask);
      // Copy 1: around top-left finder
      for (let i = 0; i <= 5; i += 1) grid[i][8] = (fb >>> i) & 1;
      grid[7][8] = (fb >>> 6) & 1;
      grid[8][8] = (fb >>> 7) & 1;
      grid[8][7] = (fb >>> 8) & 1;
      for (let i = 9; i < 15; i += 1) grid[8][14 - i] = (fb >>> i) & 1;
      // Copy 2: top-right & bottom-left
      for (let i = 0; i < 8; i += 1) grid[8][size - 1 - i] = (fb >>> i) & 1;
      for (let i = 8; i < 15; i += 1) grid[size - 15 + i][8] = (fb >>> i) & 1;
      grid[size - 8][8] = 1;
    }

    function maskBit(mask, r, c) {
      switch (mask) {
        case 0: return (r + c) % 2 === 0;
        case 1: return r % 2 === 0;
        case 2: return c % 3 === 0;
        case 3: return (r + c) % 3 === 0;
        case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
        case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
        case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
        case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
        default: return false;
      }
    }

    function scorePenalty(grid) {
      let penalty = 0;
      // Rule 1: adjacent runs >= 5
      for (let r = 0; r < size; r += 1) {
        let runColor = grid[r][0];
        let runLen = 1;
        for (let c = 1; c < size; c += 1) {
          if (grid[r][c] === runColor) {
            runLen += 1;
            if (runLen === 5) penalty += 3;
            else if (runLen > 5) penalty += 1;
          } else {
            runColor = grid[r][c];
            runLen = 1;
          }
        }
      }
      for (let c = 0; c < size; c += 1) {
        let runColor = grid[0][c];
        let runLen = 1;
        for (let r = 1; r < size; r += 1) {
          if (grid[r][c] === runColor) {
            runLen += 1;
            if (runLen === 5) penalty += 3;
            else if (runLen > 5) penalty += 1;
          } else {
            runColor = grid[r][c];
            runLen = 1;
          }
        }
      }
      // Rule 2: 2x2 blocks
      for (let r = 0; r < size - 1; r += 1) {
        for (let c = 0; c < size - 1; c += 1) {
          const v = grid[r][c];
          if (v === grid[r][c + 1] && v === grid[r + 1][c] && v === grid[r + 1][c + 1]) {
            penalty += 3;
          }
        }
      }
      // Rule 3: finder-like patterns in rows/cols
      for (let r = 0; r < size; r += 1) {
        for (let c = 0; c <= size - 11; c += 1) {
          if (
            (grid[r][c] === 1 && grid[r][c + 1] === 0 && grid[r][c + 2] === 1 &&
              grid[r][c + 3] === 1 && grid[r][c + 4] === 1 && grid[r][c + 5] === 0 &&
              grid[r][c + 6] === 1 && grid[r][c + 7] === 0 && grid[r][c + 8] === 0 &&
              grid[r][c + 9] === 0 && grid[r][c + 10] === 0) ||
            (grid[r][c] === 0 && grid[r][c + 1] === 0 && grid[r][c + 2] === 0 &&
              grid[r][c + 3] === 0 && grid[r][c + 4] === 1 && grid[r][c + 5] === 0 &&
              grid[r][c + 6] === 1 && grid[r][c + 7] === 1 && grid[r][c + 8] === 1 &&
              grid[r][c + 9] === 0 && grid[r][c + 10] === 1)
          ) {
            penalty += 40;
          }
        }
      }
      for (let c = 0; c < size; c += 1) {
        for (let r = 0; r <= size - 11; r += 1) {
          if (
            (grid[r][c] === 1 && grid[r + 1][c] === 0 && grid[r + 2][c] === 1 &&
              grid[r + 3][c] === 1 && grid[r + 4][c] === 1 && grid[r + 5][c] === 0 &&
              grid[r + 6][c] === 1 && grid[r + 7][c] === 0 && grid[r + 8][c] === 0 &&
              grid[r + 9][c] === 0 && grid[r + 10][c] === 0) ||
            (grid[r][c] === 0 && grid[r + 1][c] === 0 && grid[r + 2][c] === 0 &&
              grid[r + 3][c] === 0 && grid[r + 4][c] === 1 && grid[r + 5][c] === 0 &&
              grid[r + 6][c] === 1 && grid[r + 7][c] === 1 && grid[r + 8][c] === 1 &&
              grid[r + 9][c] === 0 && grid[r + 10][c] === 1)
          ) {
            penalty += 40;
          }
        }
      }
      // Rule 4: dark ratio balance
      let dark = 0;
      for (let r = 0; r < size; r += 1) {
        for (let c = 0; c < size; c += 1) dark += grid[r][c];
      }
      const total = size * size;
      const k = Math.floor(Math.abs(dark * 20 - total * 10) / total);
      penalty += k * 10;
      return penalty;
    }

    let bestGrid = null;
    let bestPenalty = Infinity;

    for (let mask = 0; mask < 8; mask += 1) {
      const candidate = modules.map((row, r) => {
        const copy = new Uint8Array(row);
        for (let c = 0; c < size; c += 1) {
          if (!isFunction[r][c] && maskBit(mask, r, c)) {
            copy[c] ^= 1;
          }
        }
        return copy;
      });
      applyFormat(candidate, mask);
      const p = scorePenalty(candidate);
      if (p < bestPenalty) {
        bestPenalty = p;
        bestGrid = candidate;
      }
    }

    return { size, version, modules: bestGrid };
  }

  function renderQrSvgString(text, label) {
    const qr = createQrMatrix(text);
    const quiet = 4;
    const dim = qr.size + quiet * 2;
    const pathParts = [];
    for (let r = 0; r < qr.size; r += 1) {
      let c = 0;
      while (c < qr.size) {
        if (qr.modules[r][c]) {
          const start = c;
          while (c < qr.size && qr.modules[r][c]) c += 1;
          pathParts.push(`M${start + quiet},${r + quiet}h${c - start}v1h-${c - start}z`);
        } else {
          c += 1;
        }
      }
    }
    const safeLabel = String(label || 'QR code for AfrikaBurn 2027 cost calculator')
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dim} ${dim}" ` +
      `role="img" aria-label="${safeLabel}" shape-rendering="crispEdges">` +
      `<rect width="${dim}" height="${dim}" fill="#ffffff"/>` +
      `<path d="${pathParts.join('')}" fill="#000000"/>` +
      `</svg>`
    );
  }

  /* ---------- Clipboard Helper with Robust Fallback ---------- */
  async function copyTextWithFallback(text, docRef, navRef) {
    const doc = docRef || (typeof document !== 'undefined' ? document : null);
    const nav = navRef || (typeof navigator !== 'undefined' ? navigator : null);

    if (nav && nav.clipboard && typeof nav.clipboard.writeText === 'function') {
      try {
        await nav.clipboard.writeText(text);
        return { ok: true, method: 'clipboard' };
      } catch (_) {
        // Fall through to textarea + execCommand fallback.
      }
    }

    if (doc && doc.body) {
      const ta = doc.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-9999px';
      ta.style.left = '-9999px';
      ta.style.opacity = '0';
      doc.body.appendChild(ta);
      ta.focus();
      ta.select();
      ta.setSelectionRange(0, ta.value.length);
      let copied = false;
      try {
        copied = typeof doc.execCommand === 'function' && doc.execCommand('copy');
      } catch (_) {
        copied = false;
      }
      doc.body.removeChild(ta);
      if (copied) {
        return { ok: true, method: 'execCommand' };
      }
    }

    return { ok: false, method: 'manual' };
  }

  /* ---------- Public Pure API (for unit tests & inspection) ---------- */
  const api = Object.freeze({
    CANONICAL_URL,
    FRAGMENT_VERSION,
    SHARED_FIELDS,
    PERSONAL_FIELDS,
    ALL_MONEY_FIELDS,
    resolveBudgetAttribution,
    buildIosStoreUrl,
    buildPlayStoreUrl,
    parseHeadcount,
    parseZarToCents,
    formatZar,
    formatCentsForInput,
    pluralPeople,
    splitCentsEvenly,
    describeUnevenSplit,
    computeEstimate,
    buildShareFragment,
    buildShareUrl,
    parseShareFragment,
    buildShareMessage,
    createQrMatrix,
    renderQrSvgString,
    copyTextWithFallback,
  });

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (globalScope) {
    globalScope.AfrikaBurnBudget = api;
  }

  /* ---------- Browser DOM Wiring ---------- */
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return;
  }

  function initDom() {
    const form = document.getElementById('budget-form');
    if (!form) return;

    // 1. Apply campaign-tagged store links (ab27_budget; preserves share channel on Play)
    const activeAttr = resolveBudgetAttribution(window.location.search);
    const iosUrl = buildIosStoreUrl(activeAttr);
    const playUrl = buildPlayStoreUrl(activeAttr);
    document.querySelectorAll('a[data-store="ios"]').forEach((a) => a.setAttribute('href', iosUrl));
    document.querySelectorAll('a[data-store="android"]').forEach((a) => a.setAttribute('href', playUrl));

    // 2. Gather DOM references
    const peopleInput = document.getElementById('input-people');
    const peopleDecBtn = document.getElementById('btn-people-dec');
    const peopleIncBtn = document.getElementById('btn-people-inc');
    const clearAllBtn = document.getElementById('btn-clear-all');
    const printBtn = document.getElementById('btn-print');

    const fieldInputs = {};
    for (const field of ALL_MONEY_FIELDS) {
      fieldInputs[field.key] = document.getElementById(`input-${field.key}`);
    }

    const snapshotBanner = document.getElementById('snapshot-banner');
    const snapshotText = document.getElementById('snapshot-banner-text');
    const snapshotResetBtn = document.getElementById('btn-snapshot-reset');

    const statusBanner = document.getElementById('estimate-status');
    const statusTitle = document.getElementById('estimate-status-title');
    const statusDetail = document.getElementById('estimate-status-detail');

    const outSharedTotal = document.getElementById('out-shared-total');
    const outSharedBreakdown = document.getElementById('out-shared-breakdown');
    const outEqualShare = document.getElementById('out-equal-share');
    const outEqualMeta = document.getElementById('out-equal-meta');
    const outUnevenNote = document.getElementById('out-uneven-note');

    const outPlusOneCard = document.getElementById('out-plus-one-card');
    const outPlusOneHeadline = document.getElementById('out-plus-one-headline');
    const outPlusOneDetail = document.getElementById('out-plus-one-detail');

    const outPersonalSubtotal = document.getElementById('out-personal-subtotal');
    const outUserTotal = document.getElementById('out-user-total');
    const outUserFormula = document.getElementById('out-user-formula');
    const outPersonalBreakdown = document.getElementById('out-personal-breakdown');

    const openShareBtn = document.getElementById('btn-open-share');
    const shareHintEl = document.getElementById('share-hint');
    const sharePreviewPanel = document.getElementById('share-preview-panel');
    const sharePreviewText = document.getElementById('share-preview-text');
    const shareWhatsappBtn = document.getElementById('btn-share-whatsapp');
    const shareNativeBtn = document.getElementById('btn-share-native');
    const copyMessageBtn = document.getElementById('btn-copy-message');
    const copyLinkBtn = document.getElementById('btn-copy-link');
    const copyStatusEl = document.getElementById('copy-status');
    const manualCopyWrap = document.getElementById('manual-copy-wrap');
    const manualCopyArea = document.getElementById('manual-copy-area');

    const qrBox = document.getElementById('qr-box');
    const qrHeading = document.getElementById('qr-heading');
    const qrSubcopy = document.getElementById('qr-subcopy');

    let sharePanelOpen = false;
    let lastQrTarget = '';
    let latestEstimate = null;

    // Show native share button only where Web Share API is available
    if (shareNativeBtn) {
      shareNativeBtn.hidden = typeof navigator.share !== 'function';
    }

    function readRawInputs() {
      const raw = { people: peopleInput ? peopleInput.value : '' };
      for (const field of ALL_MONEY_FIELDS) {
        const el = fieldInputs[field.key];
        raw[field.key] = el ? el.value : '';
      }
      return raw;
    }

    function setTextIfChanged(el, nextText) {
      if (el && el.textContent !== nextText) {
        el.textContent = nextText;
      }
    }

    function setFieldValidation(inputEl, errorElId, status, errorMsg) {
      if (!inputEl) return;
      const errEl = document.getElementById(errorElId);
      const isInvalid = status === 'invalid';
      inputEl.setAttribute('aria-invalid', isInvalid ? 'true' : 'false');
      inputEl.classList.toggle('is-invalid', isInvalid);
      if (errEl) {
        const nextMsg = isInvalid ? errorMsg : '';
        setTextIfChanged(errEl, nextMsg);
        errEl.hidden = !isInvalid;
      }
    }

    function setOmittedBadge(key, status) {
      const badge = document.getElementById(`state-${key}`);
      if (!badge) return;
      if (status === 'empty') {
        badge.textContent = 'Omitted';
        badge.dataset.state = 'empty';
      } else if (status === 'invalid') {
        badge.textContent = 'Fix input';
        badge.dataset.state = 'invalid';
      } else {
        badge.textContent = 'Entered';
        badge.dataset.state = 'valid';
      }
    }

    function showSnapshotBanner(kind, message) {
      if (!snapshotBanner || !snapshotText) return;
      snapshotBanner.dataset.kind = kind;
      snapshotText.textContent = message;
      snapshotBanner.hidden = false;
    }

    function hideSnapshotBanner() {
      if (snapshotBanner) snapshotBanner.hidden = true;
    }

    function clearHashQuietly() {
      if (window.location.hash && typeof window.history.replaceState === 'function') {
        try {
          window.history.replaceState(null, '', window.location.pathname + window.location.search);
        } catch (_) {}
      }
    }

    function resetAllInputs() {
      if (peopleInput) peopleInput.value = '';
      for (const field of ALL_MONEY_FIELDS) {
        if (fieldInputs[field.key]) fieldInputs[field.key].value = '';
      }
      sharePanelOpen = false;
      if (sharePreviewPanel) sharePreviewPanel.hidden = true;
      if (openShareBtn) openShareBtn.setAttribute('aria-expanded', 'false');
      if (copyStatusEl) copyStatusEl.textContent = '';
      if (manualCopyWrap) manualCopyWrap.hidden = true;
      hideSnapshotBanner();
      clearHashQuietly();
      update();
    }

    function applyFragmentFromLocation(options) {
      const isHashChange = Boolean(options && options.isHashChange);
      const parsed = parseShareFragment(window.location.hash);
      if (parsed.status === 'valid') {
        if (peopleInput) peopleInput.value = String(parsed.data.people);
        for (const field of SHARED_FIELDS) {
          const el = fieldInputs[field.key];
          if (!el) continue;
          if (Object.prototype.hasOwnProperty.call(parsed.data.shared, field.key)) {
            el.value = formatCentsForInput(parsed.data.shared[field.key]);
          } else {
            el.value = '';
          }
        }
        // Personal fields start clean on initial shared-link load; preserve if already typing
        if (!isHashChange) {
          for (const field of PERSONAL_FIELDS) {
            if (fieldInputs[field.key]) fieldInputs[field.key].value = '';
          }
        }
        // Drop fragment after reading so Back/skip-link/reload cannot overwrite user edits
        clearHashQuietly();
        showSnapshotBanner(
          'loaded',
          `Loaded a shared group snapshot (${pluralPeople(parsed.data.people)}). ` +
          'Editing numbers changes your copy only — this link is a snapshot, never a live budget. ' +
          'Personal costs stay blank and private on your device.'
        );
      } else if (parsed.status === 'malformed' && !isHashChange) {
        if (peopleInput) peopleInput.value = '';
        for (const field of ALL_MONEY_FIELDS) {
          if (fieldInputs[field.key]) fieldInputs[field.key].value = '';
        }
        clearHashQuietly();
        showSnapshotBanner(
          'warning',
          'That shared link could not be read, so a clean calculator was opened.'
        );
      }
    }

    function renderBreakdownList(container, fields, parsedMap) {
      if (!container) return;
      container.textContent = '';
      for (const field of fields) {
        const res = parsedMap[field.key];
        const li = document.createElement('li');
        const nameSpan = document.createElement('span');
        nameSpan.className = 'bd-label';
        nameSpan.textContent = field.label;

        const valSpan = document.createElement('span');
        valSpan.className = 'bd-val';
        if (res.status === 'valid') {
          valSpan.textContent = formatZar(res.cents);
        } else if (res.status === 'empty') {
          valSpan.textContent = 'Not entered';
          valSpan.classList.add('is-muted');
        } else {
          valSpan.textContent = 'Invalid';
          valSpan.classList.add('is-error');
        }
        li.appendChild(nameSpan);
        li.appendChild(valSpan);
        container.appendChild(li);
      }
    }

    function updateQr(estimate) {
      if (!qrBox) return;
      const targetUrl = estimate.canShare ? buildShareUrl(estimate) : CANONICAL_URL;
      const isSnapshot = estimate.canShare;

      if (qrHeading) {
        qrHeading.textContent = isSnapshot
          ? 'Scan this shared group snapshot'
          : 'Scan to open this calculator';
      }
      if (qrSubcopy) {
        setTextIfChanged(
          qrSubcopy,
          isSnapshot
            ? 'QR includes these shared group numbers (personal spending is never encoded). Calculator resource URL:'
            : 'Share on a screen or printout so campmates can test their own numbers. Resource URL:'
        );
      }

      if (targetUrl !== lastQrTarget) {
        const svgStr = renderQrSvgString(
          targetUrl,
          isSnapshot
            ? 'QR code for shared AfrikaBurn 2027 group cost snapshot'
            : 'QR code for AfrikaBurn 2027 cost calculator'
        );
        qrBox.innerHTML = svgStr;
        lastQrTarget = targetUrl;
      }
    }

    function updateSharePreview(estimate) {
      if (!openShareBtn) return;
      openShareBtn.disabled = !estimate.canShare;

      if (shareHintEl) {
        if (estimate.hasSharedErrors) {
          shareHintEl.textContent = 'Fix invalid group inputs above before sharing.';
        } else if (estimate.people.status !== 'valid') {
          shareHintEl.textContent = 'Enter a group size (1 or more) and at least one shared cost (or R0) to preview and share.';
        } else if (estimate.validSharedCount === 0) {
          shareHintEl.textContent = 'Enter at least one shared amount (or R0) to preview and share.';
        } else {
          shareHintEl.textContent = 'Preview the exact message first. Personal spending is always omitted.';
        }
      }

      if (!estimate.canShare) {
        sharePanelOpen = false;
        if (sharePreviewPanel) sharePreviewPanel.hidden = true;
        openShareBtn.setAttribute('aria-expanded', 'false');
        return;
      }

      const msg = buildShareMessage(estimate);
      if (sharePreviewText) sharePreviewText.textContent = msg;
      if (shareWhatsappBtn) {
        shareWhatsappBtn.setAttribute('href', `https://wa.me/?text=${encodeURIComponent(msg)}`);
      }
      if (sharePreviewPanel) {
        sharePreviewPanel.hidden = !sharePanelOpen;
      }
      openShareBtn.setAttribute('aria-expanded', sharePanelOpen ? 'true' : 'false');
    }

    function update() {
      const estimate = computeEstimate(readRawInputs());
      latestEstimate = estimate;

      // Field validation states & omitted indicators
      setFieldValidation(peopleInput, 'error-people', estimate.people.status, estimate.people.error);
      setOmittedBadge('people', estimate.people.status);
      for (const field of ALL_MONEY_FIELDS) {
        const parsed = estimate.fields[field.key];
        setFieldValidation(fieldInputs[field.key], `error-${field.key}`, parsed.status, parsed.error);
        setOmittedBadge(field.key, parsed.status);
      }

      // Stepper button bounds
      if (peopleDecBtn) {
        const cur = estimate.people.status === 'valid' ? estimate.people.count : 0;
        peopleDecBtn.disabled = cur <= 1;
      }
      if (peopleIncBtn) {
        const cur = estimate.people.status === 'valid' ? estimate.people.count : 0;
        peopleIncBtn.disabled = cur >= MAX_PEOPLE;
      }

      // Status banner (only rewrite text when it actually changes to avoid screen-reader noise)
      if (statusBanner && statusTitle && statusDetail) {
        if (estimate.hasAnyErrors) {
          statusBanner.dataset.state = 'error';
          setTextIfChanged(statusTitle, 'Check invalid inputs');
          const invalidNames = [];
          if (estimate.people.status === 'invalid') invalidNames.push('People in group');
          estimate.invalidShared.forEach((f) => invalidNames.push(f.label));
          estimate.invalidPersonal.forEach((f) => invalidNames.push(f.label));
          setTextIfChanged(statusDetail, `Fix: ${invalidNames.join(', ')}.`);
        } else if (estimate.isComplete) {
          statusBanner.dataset.state = 'complete';
          setTextIfChanged(statusTitle, 'Complete estimate');
          setTextIfChanged(
            statusDetail,
            'All shared and personal fields entered (including any explicit R0 amounts).'
          );
        } else {
          statusBanner.dataset.state = 'incomplete';
          setTextIfChanged(statusTitle, 'Incomplete estimate');
          setTextIfChanged(
            statusDetail,
            `Omitted (${estimate.omittedAll.length}): ${estimate.omittedAll.join(', ')}. ` +
            'Blank fields are excluded from totals — enter 0 where a cost does not apply.'
          );
        }
      }

      // Shared total
      if (outSharedTotal) {
        outSharedTotal.textContent =
          estimate.sharedTotalCents === null ? '—' : formatZar(estimate.sharedTotalCents);
      }
      renderBreakdownList(outSharedBreakdown, SHARED_FIELDS, estimate.fields);

      // Equal share
      if (outEqualShare && outEqualMeta) {
        if (estimate.currentSplit) {
          outEqualShare.textContent = formatZar(estimate.currentSplit.roundedCents);
          outEqualMeta.textContent =
            estimate.people.count === 1
              ? '1 person (full shared total)'
              : `Each of ${pluralPeople(estimate.people.count)}`;
        } else {
          outEqualShare.textContent = '—';
          outEqualMeta.textContent =
            estimate.people.status === 'invalid'
              ? 'Enter a valid group size'
              : 'Enter group size to split';
        }
      }

      if (outUnevenNote) {
        const unevenMsg = describeUnevenSplit(estimate.currentSplit);
        outUnevenNote.textContent = unevenMsg;
        outUnevenNote.hidden = !unevenMsg;
      }

      // +1 person effect
      if (outPlusOneCard && outPlusOneHeadline && outPlusOneDetail) {
        if (estimate.plusOneSplit) {
          const nextCount = estimate.people.count + 1;
          outPlusOneCard.hidden = false;
          outPlusOneHeadline.textContent =
            `With ${pluralPeople(nextCount)}: ${formatZar(estimate.plusOneSplit.roundedCents)} each`;
          const extraUneven = describeUnevenSplit(estimate.plusOneSplit);
          if (estimate.sharedTotalCents === 0) {
            outPlusOneDetail.textContent =
              'At the same R0 shared cost, adding one more person keeps each share at R0.';
          } else if (estimate.plusOneSavingsCents === 0) {
            outPlusOneDetail.textContent =
              `Saves less than R0.01 per person at the same ${formatZar(estimate.sharedTotalCents)} shared total.` +
              (extraUneven ? ` ${extraUneven}` : '');
          } else {
            outPlusOneDetail.textContent =
              `Saves ${formatZar(estimate.plusOneSavingsCents)} per person at the same ${formatZar(estimate.sharedTotalCents)} shared total.` +
              (extraUneven ? ` ${extraUneven}` : '');
          }
        } else if (estimate.currentSplit && estimate.people.count >= MAX_PEOPLE) {
          outPlusOneCard.hidden = false;
          outPlusOneHeadline.textContent = `Maximum ${MAX_PEOPLE} people reached`;
          outPlusOneDetail.textContent = 'Lower the group count to compare adding one more person.';
        } else {
          outPlusOneCard.hidden = false;
          outPlusOneHeadline.textContent = 'Add one more person comparison';
          outPlusOneDetail.textContent =
            'Enter your group size and shared costs to see how much each person saves if one more campmate joins.';
        }
      }

      // Personal subtotal & User total
      if (outPersonalSubtotal) {
        outPersonalSubtotal.textContent =
          estimate.personalTotalCents === null ? '—' : formatZar(estimate.personalTotalCents);
      }
      renderBreakdownList(outPersonalBreakdown, PERSONAL_FIELDS, estimate.fields);

      if (outUserTotal && outUserFormula) {
        if (estimate.userTotalCents !== null) {
          outUserTotal.textContent = formatZar(estimate.userTotalCents);
          outUserFormula.textContent =
            `${formatZar(estimate.currentSplit.roundedCents)} equal share + ` +
            `${formatZar(estimate.personalTotalCents)} personal` +
            (estimate.omittedPersonal.length > 0 ? ' (personal costs incomplete)' : '');
        } else {
          outUserTotal.textContent = '—';
          outUserFormula.textContent = estimate.hasAnyErrors
            ? 'Fix invalid inputs to calculate your total'
            : 'Enter group size to combine your equal share with personal costs';
        }
      }

      updateSharePreview(estimate);
      updateQr(estimate);
    }

    // Input listeners
    if (peopleInput) {
      peopleInput.addEventListener('input', update);
    }
    for (const field of ALL_MONEY_FIELDS) {
      const el = fieldInputs[field.key];
      if (el) el.addEventListener('input', update);
    }

    // Stepper listeners (never lose any other inputs)
    if (peopleDecBtn && peopleInput) {
      peopleDecBtn.addEventListener('click', () => {
        const cur = parseHeadcount(peopleInput.value);
        if (cur.status === 'valid' && cur.count > 1) {
          peopleInput.value = String(cur.count - 1);
          update();
        }
      });
    }
    if (peopleIncBtn && peopleInput) {
      peopleIncBtn.addEventListener('click', () => {
        const cur = parseHeadcount(peopleInput.value);
        if (cur.status === 'valid') {
          if (cur.count < MAX_PEOPLE) {
            peopleInput.value = String(cur.count + 1);
            update();
          }
        } else {
          peopleInput.value = '1';
          update();
        }
      });
    }

    if (clearAllBtn) {
      clearAllBtn.addEventListener('click', resetAllInputs);
    }
    if (snapshotResetBtn) {
      snapshotResetBtn.addEventListener('click', resetAllInputs);
    }
    if (printBtn) {
      printBtn.addEventListener('click', () => window.print());
    }

    // Share preview toggle
    if (openShareBtn) {
      openShareBtn.addEventListener('click', () => {
        if (!latestEstimate || !latestEstimate.canShare) return;
        sharePanelOpen = !sharePanelOpen;
        if (copyStatusEl) copyStatusEl.textContent = '';
        if (manualCopyWrap) manualCopyWrap.hidden = true;
        updateSharePreview(latestEstimate);
        if (sharePanelOpen && sharePreviewPanel) {
          sharePreviewPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      });
    }

    async function handleCopy(text, successLabel) {
      if (!text) return;
      if (manualCopyWrap) manualCopyWrap.hidden = true;
      const res = await copyTextWithFallback(text);
      if (res.ok) {
        if (copyStatusEl) copyStatusEl.textContent = successLabel;
      } else {
        if (copyStatusEl) {
          copyStatusEl.textContent = 'Automatic copy was blocked — select and copy the text below.';
        }
        if (manualCopyWrap && manualCopyArea) {
          manualCopyArea.value = text;
          manualCopyWrap.hidden = false;
          manualCopyArea.focus();
          manualCopyArea.select();
        }
      }
    }

    if (copyMessageBtn) {
      copyMessageBtn.addEventListener('click', () => {
        if (!latestEstimate || !latestEstimate.canShare) return;
        handleCopy(buildShareMessage(latestEstimate), 'Group estimate copied to clipboard.');
      });
    }

    if (copyLinkBtn) {
      copyLinkBtn.addEventListener('click', () => {
        if (!latestEstimate || !latestEstimate.canShare) return;
        handleCopy(buildShareUrl(latestEstimate), 'Snapshot link copied to clipboard.');
      });
    }

    if (shareNativeBtn) {
      shareNativeBtn.addEventListener('click', async () => {
        if (!latestEstimate || !latestEstimate.canShare) return;
        if (typeof navigator.share !== 'function') {
          if (copyStatusEl) copyStatusEl.textContent = 'Native sharing is not available here — use WhatsApp or Copy.';
          return;
        }
        const text = buildShareMessage(latestEstimate);
        try {
          await navigator.share({
            title: 'AfrikaBurn 2027 group cost estimate',
            text,
          });
          if (copyStatusEl) copyStatusEl.textContent = 'Shared group estimate.';
        } catch (err) {
          if (err && err.name === 'AbortError') {
            if (copyStatusEl) copyStatusEl.textContent = 'Share cancelled.';
          } else {
            if (copyStatusEl) copyStatusEl.textContent = 'Could not open native share — use WhatsApp or Copy below.';
          }
        }
      });
    }

    window.addEventListener('hashchange', () => {
      applyFragmentFromLocation({ isHashChange: true });
      update();
    });

    // Initial load
    applyFragmentFromLocation({ isHashChange: false });
    update();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDom);
  } else {
    initDom();
  }
})(typeof window !== 'undefined' ? window : globalThis);
