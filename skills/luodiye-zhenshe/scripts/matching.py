"""Evidence and in-image text records. Visual judgments stay with the reviewer."""
from collections import Counter, defaultdict

ROLES = ('bubble', 'icon', 'action', 'status', 'parameter', 'label')
STYLE_ONLY = ('仅风格', '仅风格参考', '风格参考', 'style_only')


def require(ok, message):
    if not ok:
        raise SystemExit(message)


def written(value):
    return isinstance(value, str) and bool(value.strip())


def observation(value):
    return written(value) and value.strip().casefold() not in {
        'true', 'false', 'ok', 'pass', 'yes', 'n/a', '通过', '是', '否', '无',
        '已核对', '匹配', '同上', '待定', '待补', '待填', '已检查', '一致', '-'
    }


def primary_issue(ref, point=None):
    if ref['category'] in ('排除', '待分类'):
        return '请先审查主参考'
    if ref['category'] in STYLE_ONLY or point in ref.get('style_only_for', []):
        return '仅风格参考不能作为该卖点主图，请按动作和可见结果补搜'
    return ''


def primary(ref, point=None):
    issue = primary_issue(ref, point)
    require(not issue, issue)


def pairs(items, planned=False):
    require(isinstance(items, list), 'required_text 或复核 items 必须是数组')
    counts = Counter()
    for item in items:
        require(isinstance(item, dict) and written(item.get('anchor')) and written(item.get('text')),
                '每个功能短字需写图内位置 anchor 和逐字内容 text')
        if planned:
            require(item['anchor'].strip() not in ('图外', '图外说明', '页面正文', '正文', '图外文案'),
                    '必留短字需定位到图内对象')
            require(item.get('role') in ROLES, '功能短字 role 应为 ' + ' / '.join(ROLES))
        counts[item['anchor'], item['text']] += 1
    return counts


def validate_brief(brief):
    require(isinstance(brief, dict), '逐图填写 match_brief 对象')
    require(brief.get('fit') in ('same', 'analogous'), 'fit 仅限 same 或 analogous，风格图不可代替卖点主图')
    for field in ('need', 'action', 'result', 'ref_action', 'ref_result', 'why'):
        require(observation(brief.get(field)), 'match_brief 需具体写明 ' + field)
    require(brief['ref_action'].strip() != brief['ref_result'].strip(), '分开写原图动作与可见结果')
    if pairs(brief.get('required_text'), planned=True):
        require(not brief.get('no_text_reason'), '有功能短字时请去掉 no_text_reason')
    else:
        require(observation(brief.get('no_text_reason')), '无功能短字时用 no_text_reason 说明画面如何自明')


def validate_review(brief, review):
    validate_brief(brief)
    require(isinstance(review, dict) and observation(review.get('visible_result'))
            and observation(review.get('note')), 'functional_review 需写选中稿的 visible_result 和图内文字复核 note')
    expected = pairs(brief['required_text'])
    readback = pairs(review.get('items'))
    require(expected == readback,
            f"图内短字或位置不符，漏读 {list((expected-readback).elements())}，多出 {list((readback-expected).elements())}")


def check_pass(job, attempt):
    if 'match_brief' in job and attempt['status'] == 'pass':
        validate_review(job['match_brief'], attempt.get('functional_review'))


def repeated_evidence(rows):
    """Flag identical observations across distinct images, without deciding semantic fit."""
    by_observation = defaultdict(set)
    for row in rows:
        brief = row.get('match_brief')
        if brief and not row.get('paused'):
            key = tuple(brief[field].strip() for field in ('ref_action', 'ref_result'))
            by_observation[key].add(row['ref'])
    return [sorted(refs) for refs in by_observation.values() if len(refs) > 1]
