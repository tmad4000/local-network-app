"""Infer ask expiry from the original message and its reviewed reply."""
from datetime import date, datetime, timedelta
import re


MONTHS = 'january february march april may june july august september october november december'.split()
MONTH_INDEX = {name: i for i, month in enumerate(MONTHS, 1) for name in (month, month[:3])}
MONTH_INDEX['sept'] = 9
NAMED_DATE = re.compile(
    r'\b(' + '|'.join(sorted(MONTH_INDEX, key=len, reverse=True)) +
    r')\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?\b', re.I)
OCCASION = re.compile(r'\b(?:ride|flight|pick(?:\s+\w+)?\s+up|drop(?:\s+\w+)?\s+off|meet|meeting|call|join|attend|RSVP|seat|ticket|appointment|event|dinner|lunch)\b', re.I)
TRANSPORT = re.compile(r'\b(?:ride|pick (?:me|us) up|drop (?:me|us) off)\b', re.I)
REPEATING = re.compile(r'\b(?:every|weekly|monthly|whenever|regularly|ongoing|again next|each week)\b', re.I)
RELATIVE = re.compile(r'\b(today|tonight|tomorr?ow|this morning|this afternoon|this evening)\b', re.I)
TIME_OF_DAY = r'(?:1[0-2]|0?[1-9])(?::?[0-5]\d)?\s*[ap]\.?\s*m\.?'
CLOCK_ZONE = r'(?:\s+(?:(?:your|my|local)\s+time|[pecm](?:s|d)?t|utc|gmt))?'
CLOCK_CONTEXT = r'(?:\s+for\s+(?:you|(?:a|our|the)\s+(?:quick\s+)?(?:call|chat)))?'
CLOCK_PROPOSAL = re.compile(
    rf'^\s*(?:(?:(?:would|does)\s+)?{TIME_OF_DAY}{CLOCK_ZONE}\s+(?:still\s+)?work{CLOCK_CONTEXT}|'
    rf'(?:is\s+)?{TIME_OF_DAY}{CLOCK_ZONE}\s+(?:a\s+good\s+time|okay|ok|good){CLOCK_CONTEXT}|'
    rf'(?:how about|what about|could we do|can we do)\s+{TIME_OF_DAY}{CLOCK_ZONE}|'
    rf'{TIME_OF_DAY}{CLOCK_ZONE}\s+instead|{TIME_OF_DAY}{CLOCK_ZONE}(?=\s*\?))\s*\??\s*$', re.I)
RELATIVE_PROPOSAL = re.compile(
    rf'^\s*(?:(?:how about|what about|maybe|try)\s+)?(?:later\s+)?{RELATIVE.pattern}'
    r'(?:\s+later|\s+work(?:\s+for you)?)?\s*\?\s*$', re.I)
NOW_PROPOSAL = re.compile(
    r"^\s*(?:(?:(?:does|would)\s+)?(?:right\s+)?now(?:\s+(?:still\s+)?work(?:\s+for you)?)?|"
    r"(?:how is|is)\s+now(?:\s+a\s+(?:good|bad)\s+time)?|"
    r"(?:(?:are\s+)?you\s+)?(?:still\s+)?(?:free|available|ready)\s+(?:right\s+)?now|"
    r"where are you\s+(?:right\s+)?now)\s*\?+\s*$", re.I)
CALL = r'(?:a\s+(?:quick\s+)?(?:call|chat)|talk|chat|speak|hop on (?:a )?call)'
CALL_AVAILABILITY = re.compile(
    rf"\b(?:just\s+(?:tried|called|rang)\b[^.!?\n]*\b(?:call|talk|chat)\b|"
    rf"(?:are you|you(?:'re| are))\s+(?:still\s+)?around\s+(?:for|to)\s+{CALL}\b|"
    rf"{CALL}\s+(?:right\s+)?now\b|(?:free|available)\s+(?:right\s+)?now\s+(?:for|to)\s+{CALL}\b)", re.I)
CALL_EVENT = r"(?:(?:a|our|the|this)\s+(?:(?:quick|fun|brief|short|phone|video)\s+){0,3}(?:call|chat))"
SPEAK = r"(?:(?:talk|speak|chat)(?:\s+(?:briefly|live|for\s+(?:a minute|a moment|a few minutes)))?)"
PHONE = r"(?:(?:call|ring|phone)(?:\s+(?:me|you|us))?(?:\s+(?:right\s+)?back)?|give\s+(?:me|you|us)\s+a call)"
CALL_ACTION = rf"(?:{PHONE}|{SPEAK}|hop on (?:a call|the phone))"
CLOCK_CALL_PROPOSAL = re.compile(
    rf"^\s*(?:wanna|want to|do you want to|shall we|can we|could we|can you|could you|are you free to|"
    rf"can i|may i|could i)\s+{CALL_ACTION}\s+(?:{RELATIVE.pattern}\s+)?(?:at\s+)?"
    rf"{TIME_OF_DAY}{CLOCK_ZONE}(?:\s+{RELATIVE.pattern})?\s*\??\s*$",re.I)
WEEKDAYS = ('monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday')
WEEKDAY = '|'.join(WEEKDAYS)
WEEKDAY_LABEL = rf"(?:this\s+|next\s+|coming\s+)?(?:{WEEKDAY})(?:\s+(?:the\s+)?\d{{1,2}}(?:st|nd|rd|th))?"
SLOT_CLOCK = rf"(?:{TIME_OF_DAY}|(?:[01]?\d|2[0-3]):[0-5]\d|(?:1[0-2]|0?[1-9])[0-5]\d){CLOCK_ZONE}"
WEEKDAY_SLOT = re.compile(
    rf"\b(?:{WEEKDAY_LABEL}\s+(?:at|around)\s+{SLOT_CLOCK}|{SLOT_CLOCK}\s+(?:on\s+)?{WEEKDAY_LABEL})(?!\w)",
    re.I)
WEEKDAY_PARTS = re.compile(
    rf"\b(?:(this|next|coming)\s+)?({WEEKDAY})(?:\s+(?:the\s+)?(\d{{1,2}})(?:st|nd|rd|th))?\b",
    re.I)
SLOT_PROPOSAL_LEAD = re.compile(
    r"\b(?:how about|what about|(?:calendar )?invit(?:e|ation) (?:for|at)|"
    r"(?:are you|are we) (?:free|available)(?: at| on)?|"
    r"(?:want to|can we|could we|shall we|let's|let’s) (?:meet|call|talk|speak)(?: at| on)?|"
    r"(?:would|does)|moved (?:it |the (?:call|meeting) )?to)\s*$", re.I)
SLOT_PROPOSAL_TAIL = re.compile(
    r"^\s*[,–—-]?\s*(?:(?:does|would)\s+(?:that|this|it)\s+)?(?:still\s+)?work(?: for you)?\s*\?",
    re.I)
NEAR_DURATION = (r"(?:in\s+(?:a minute|a moment|a bit|a few minutes|half an hour|an?\s+(?:hour|hr)|"
                 r"(?:[1-9]\d?|five|ten|fifteen|twenty|thirty|forty|forty-five)"
                 r"(?:\s+(?:minutes?|mins?))?))")
CALL_PROMPT = re.compile(
    rf"^\s*(?:(?:hi|hey|hello|ok(?:ay)?)\s*[,!]?\s+)?"
    rf"(?:(?:(?:may|can|could|would|shall)\s+(?:i|you|we)\s+)(?:please\s+|still\s+)?{CALL_ACTION}|"
    rf"(?:(?:are\s+)?you\s+)?(?:still\s+)?(?:free|available|around|ready|able)\s+(?:(?:for\s+{CALL_EVENT})|(?:to\s+{CALL_ACTION}))|"
    rf"(?:got|(?:do you )?have(?: you got)?)\s+(?:a minute|a moment|a few minutes|[1-9]\d?\s+min(?:ute)?s?)\s+to\s+{CALL_ACTION}|"
    rf"(?:do you want\s+{CALL_EVENT}|time for\s+{CALL_EVENT}|(?:quick|short) call|call me|call now)|"
    rf"(?:does\s+now\s+(?:still\s+)?work|(?:is\s+)?now\s+(?:still\s+)?a\s+(?:good|bad)\s+time)"
    rf"\s+(?:for\s+{CALL_EVENT}|to\s+{CALL_ACTION}))"
    rf"(?:\s+(?P<timing>right now|now|later|soon|{NEAR_DURATION}|{RELATIVE.pattern}|(?:on\s+)?(?:{WEEKDAY})))?"
    r"(?:\s+please)?\s*[?!.]*\s*$", re.I)
CALL_SCHEDULING = re.compile(
    rf"\bwhen\s+(?:can|could|will)\s+(?:you|we|i)\s+{CALL_ACTION}\b|"
    rf"^\s*(?:when\s+(?:(?:can|could|shall|will)\s+we\s+connect|(?:is\s+good|works)(?:\s+to\s+connect)?)|shall we connect)"
    rf"\s+{RELATIVE.pattern}\s*\?+\s*$", re.I)
SHORT_EVENT_PROMPT = re.compile(
    rf"^\s*(?:dinner|lunch|coffee|quick sync)(?:\s+(?P<timing>ok(?:ay)?|{RELATIVE.pattern}|(?:on\s+)?(?:{WEEKDAY})))?\s*\?+\s*$", re.I)
QUICK_CALL_OFFER = re.compile(
    rf"^\s*(?:want to|do you want to|would you like to|(?:i can|happy to))\s+"
    rf"(?:{CALL_ACTION}|(?:talk|speak|chat)\s+for\s+[1-9]\d?\s+min(?:ute)?s?)"
    rf"(?:\s+(?:now|{RELATIVE.pattern}))?\s*[?.!]*\s*$", re.I)


def routine_coordination(text):
    """Mark short scheduling turns that contain no topic or durable commitment."""
    return any(pattern.fullmatch(text.strip()) for pattern in
               (CALL_PROMPT, QUICK_CALL_OFFER, NOW_PROPOSAL, CLOCK_PROPOSAL, CLOCK_CALL_PROPOSAL, RELATIVE_PROPOSAL))
QUICK_ERRAND = re.compile(
    r"\b(?:want me to|would you like me to|should I|shall I|can I)\s+"
    r"(?:grab|get|bring|pick up|drop off)\s+[^.!?\n]{0,60}?"
    r"\b(?:something to (?:eat|drink)|food|breakfast|lunch|dinner|coffee|a bite|a snack)\b", re.I)
IMMEDIATE_TRANSPORT = re.compile(
    r"\b(?:can|could|would)\s+you\s+(?:give\s+(?:me|us)\s+a\s+(?:ride|lift)|"
    r"(?:pick|drop)\s+(?:me|us)\s+(?:up|off))\b[^.!?\n]*\b(?:now|on your way)\b", re.I)
FUTURE_OR_OPEN_ENDED = re.compile(
    r'\b(?:at some point|sometime|some time|anytime|any time|one day|later this|next|in\s+(?:a few|a couple of|\d+)\s+'
    r'(?:days|weeks|months)|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b', re.I)
RESCHEDULE = re.compile(r'\b(?:reschedul(?:e|ing)|another (?:day|time)|rain check|when you(?: are|\'re) free)\b', re.I)


def immediate_context(text):
    if FUTURE_OR_OPEN_ENDED.search(text):
        return None
    if CALL_AVAILABILITY.search(text):
        return 'The message checks availability for an immediate call.'
    if QUICK_ERRAND.search(text):
        return 'The message offers a one-time food or drink pickup.'
    if IMMEDIATE_TRANSPORT.search(text):
        return 'The message asks for immediate transport.'
    return None


def source_day(value):
    try:
        # Source offsets already represent the local day of the original message.
        return datetime.fromisoformat(value).date()
    except (TypeError, ValueError):
        return None


def proposed_weekdays(text, sent):
    """Resolve a weekday only when the adjacent clock time is proposed."""
    for slot in WEEKDAY_SLOT.finditer(text):
        if not (SLOT_PROPOSAL_LEAD.search(text[max(0, slot.start() - 80):slot.start()]) or
                SLOT_PROPOSAL_TAIL.match(text[slot.end():])):
            continue
        modifier, weekday, ordinal = WEEKDAY_PARTS.search(slot[0]).groups()
        offset = (WEEKDAYS.index(weekday.lower()) - sent.weekday()) % 7
        if modifier and modifier.lower() == 'next' and offset == 0:
            offset = 7
        for weeks in range(3 if ordinal else 1):
            end = sent + timedelta(days=offset + 7 * weeks)
            if not ordinal or end.day == int(ordinal):
                yield end
                break


def ask_timing(title, text, sent_at, reply=None):
    """Return the end day, certainty and whether the reviewed reply supports it."""
    sent = source_day(sent_at)
    if not sent or REPEATING.search(title) or REPEATING.search(text):
        return None
    clock_proposal = bool(CLOCK_PROPOSAL.fullmatch(text) or CLOCK_CALL_PROPOSAL.fullmatch(text))
    relative_proposal = RELATIVE_PROPOSAL.fullmatch(text) is not None
    now_proposal = NOW_PROPOSAL.fullmatch(text) is not None
    call = CALL_PROMPT.fullmatch(text)
    event = SHORT_EVENT_PROMPT.fullmatch(text)
    immediate = immediate_context(text)
    weekdays = list(proposed_weekdays(text, sent))
    if not (weekdays or call or event or immediate or clock_proposal or relative_proposal or now_proposal or OCCASION.search(title) or
            (RELATIVE.search(text) and CALL_SCHEDULING.search(text)) or
            re.search(r'\b(?:deadline|no later than|due by)\b', title, re.I)):
        return None

    # A linked reply can clarify timing, but a newer conflicting date may be a
    # reschedule. Use the later day and keep the inference provisional.
    statements = [(sent, text, False), (sent, title, False)]
    if reply:
        reply_text, reply_at = reply
        reply_day = source_day(reply_at)
        if reply_day and reply_day >= sent and not REPEATING.search(reply_text):
            statements.append((reply_day, reply_text, True))
    dates = [(end, False, False) for end in weekdays]
    weekday_evidence = {(end, False) for end in weekdays}
    for day, statement, is_reply in statements:
        if is_reply:
            for end in proposed_weekdays(statement, day):
                dates.append((end, False, True))
                weekday_evidence.add((end, True))
        for month, number, year in NAMED_DATE.findall(statement):
            try:
                end = date(int(year) if year else day.year, MONTH_INDEX[month.lower()], int(number))
                if not year and (day - end).days > 180:
                    end = end.replace(year=day.year + 1)
            except ValueError:
                continue
            if end < day:
                continue
            dates.append((end, bool(year), is_reply))
        for relative in RELATIVE.findall(statement):
            end = day + timedelta(days=relative.lower() in ('tomorrow', 'tomorow'))
            dates.append((end, OCCASION.search(statement) is not None and (is_reply or statement == title), is_reply))
        if is_reply or statement == text:
            proposal = (call or event) if not is_reply else (
                CALL_PROMPT.fullmatch(statement) or SHORT_EVENT_PROMPT.fullmatch(statement))
            if proposal and (hint := (proposal['timing'] or '').lower().removeprefix('on ')) in WEEKDAYS:
                end = day + timedelta(days=(WEEKDAYS.index(hint) - day.weekday()) % 7)
                dates.append((end, False, is_reply))
    latest_day, latest_text, uses_reply = statements[-1]
    if (uses_reply and not any(entry[2] for entry in dates) and
            (FUTURE_OR_OPEN_ENDED.search(latest_text) or RESCHEDULE.search(latest_text))):
        return None
    if dates:
        end, certain, uses_reply = max(dates)
        if len({day for day, _, _ in dates}) > 1 or (relative_proposal and not uses_reply):
            certain = False
        basis = ('Timing stated in the linked reply.' if uses_reply else
                 'The original message proposes a time relative to when it was sent.' if relative_proposal else
                 'Timing stated in the original ask.')
        if (end, uses_reply) in weekday_evidence and not certain:
            basis = ('The proposed weekday in the linked reply is resolved from its send date.' if uses_reply else
                     'The proposed weekday is resolved from the original message’s send date.')
        return dict(through=end.isoformat(), confidence='dated' if certain else 'likely', basis=basis,
                    uses_reply=uses_reply)
    if len(statements) == 3 and statements[-1][0] == sent and TRANSPORT.search(title):
        return dict(through=sent.isoformat(), confidence='likely', uses_reply=True, show_through=False,
                    basis='One-time transport request with a linked reply on the same day. The exact deadline is unconfirmed.')
    if clock_proposal:
        return dict(through=(statements[-1][0] + timedelta(days=7)).isoformat(),
                    confidence='likely', uses_reply=len(statements) == 3, show_through=False,
                    basis='The ask proposed a time without a calendar date. Expiry is estimated from the message date.')
    if now_proposal:
        return dict(through=latest_day.isoformat(), confidence='likely', uses_reply=uses_reply,
                    show_through=False, basis='The message asks about the time it was sent.')
    if immediate:
        return dict(through=latest_day.isoformat(), confidence='likely', uses_reply=uses_reply,
                    show_through=False, basis=immediate + ' Same-day expiry is estimated.')
    if call or event:
        if call and re.search(r'\bnow\b', text, re.I):
            through = latest_day
        elif call and (call['timing'] or '').lower().startswith('in '):
            # Give a short delay room to cross midnight.
            through = max(latest_day, (datetime.fromisoformat(sent_at) + timedelta(hours=2)).date())
        else:
            through = latest_day + timedelta(days=7)
        basis = ('The message is a one-off call request.' if call else 'The message proposes a one-off get-together.')
        return dict(through=through.isoformat(), confidence='likely', uses_reply=uses_reply,
                    show_through=False, basis=basis + ' The expiry window is estimated.')
    return None
