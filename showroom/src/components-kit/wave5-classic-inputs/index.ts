import type { FC } from 'react'
import { catalog } from '../../lib/catalog'
import { AudioMiniPlayer, ImageCompareSlider } from './Media'
import { CreditCardInput, PasswordStrengthMeter, PhoneCountryInput } from './Fields'
import { MentionTextarea, RichTextToolbar } from './Writing'
import { VerificationBanner } from './Verification'
import './wave5-classic-inputs.css'

function component(id: string, name: string, Demo: FC, keyboard: string, snippet: string) {
  const tokensUsed = [...new Set(Array.from(snippet.matchAll(/var\(--([\w-]+)\)/g),
    match => 'semantic.color.' + match[1]))]
  const metadata = {
    id, name, kind: 'component' as const, category: 'classic-core' as const, tier: 'standard' as const,
    a11y: { keyboard, reducedMotion: '减少动态效果时关闭过渡，保留焦点轮廓及文字反馈。' },
    tokensUsed, compatiblePresets: catalog.presets.map(p => p.id), snippet, showpiece: false as const,
  }
  // 预览标记不写入 v1 的闭合字段集合。
  Object.defineProperty(metadata, 'showpiece', { enumerable: false })
  return { metadata, implementation: { id, Demo, codeSnippet: snippet } }
}

const entries = [
  component('classic-image-compare-slider', '前后对比滑块', ImageCompareSlider, '方向键微调原图占比，Home 和 End 到两端，回车归中。',
    '<div style="color:var(--foreground)"><label>原图占比<input type="range" min="0" max="100" value="50" style="accent-color:var(--primary)"></label><output>原图 50% · 调色后 50%</output><button type="button">归中</button></div>'),
  component('classic-audio-mini-player', '迷你音频播放器', AudioMiniPlayer, '空格播放或暂停，方向键调整进度，Tab 到倍速和静音按钮后回车切换。',
    '<div role="group" aria-label="潮汐试听"><button type="button" style="background:var(--primary);color:var(--primary-foreground)">播放</button><input type="range" aria-label="播放进度" max="12" value="0"><output>0:00 / 0:12</output><button type="button">1×</button><button type="button" aria-pressed="false">静音</button></div>'),
  component('classic-credit-card-input', '银行卡分段输入', CreditCardInput, 'Tab 切换卡号、脱敏、有效期与 CVC，输入时自动分组并提示格式错误。',
    '<fieldset style="border-color:var(--input);color:var(--foreground)"><legend>演示卡片</legend><label>银行卡号<input inputmode="numeric" autocomplete="off"></label><button type="button">隐藏卡号</button><label>有效期<input placeholder="MM/YY" inputmode="numeric"></label><label>CVC<input type="password" inputmode="numeric" maxlength="4"></label><span role="status"></span></fieldset>'),
  component('classic-password-strength-meter', '密码强度计', PasswordStrengthMeter, '输入时播报四档强度，Tab 到显隐按钮，按空格切换可见性。',
    '<label>新密码<input type="password" autocomplete="new-password"></label><button type="button">显示密码</button><meter aria-label="密码强度" min="0" max="4" value="2"></meter><output style="color:var(--foreground)">一般</output><ul><li>至少 8 个字符</li><li>大小写字母</li><li>包含数字</li><li>包含符号</li></ul>'),
  component('classic-phone-country-input', '国际区号电话输入', PhoneCountryInput, '按名称或区号过滤，Tab 到下拉框用方向键选择，输入本地号码检查格式。',
    '<label>搜索区号<input type="search"></label><label>国家或地区<select><option>中国大陆 +86</option><option>新加坡 +65</option></select></label><label>本地号码<input type="tel" style="border-color:var(--input);background:var(--background)"></label><span role="status"></span>'),
  component('classic-rich-text-toolbar', '轻量富文本工具栏', RichTextToolbar, '选中文字后用 Shift+Tab 返回工具栏，回车应用格式或切换预览。',
    '<div role="group" aria-label="文本格式" style="color:var(--foreground)"><button type="button">标题</button><button type="button">加粗</button><button type="button">列表</button><button type="button">引用</button><button type="button">链接</button><button type="button">预览</button></div><textarea aria-label="编辑正文"></textarea><output>0 字</output>'),
  component('classic-mention-textarea', '成员提及与标签联想', MentionTextarea, '输入 @ 或 # 后用上下键选择，回车插入，Esc 收起候选列表。',
    '<textarea aria-label="留言" aria-autocomplete="list" placeholder="@ 提及成员，# 添加标签" style="color:var(--foreground);border-color:var(--input)"></textarea><output>已提及 0 人</output>'),
  component('classic-verification-banner', '账号验证与风险提示', VerificationBanner, '方向键切换模拟状态，回车重发，横幅内按 Esc 或关闭按钮后焦点回到触发器。',
    '<div style="background:var(--muted);color:var(--foreground)"><strong role="status">请验证邮箱</strong><button type="button">重新发送</button><button type="button" aria-label="关闭提示">×</button></div>'),
]

export const wave5ClassicInputsMetadata = entries.map(entry => entry.metadata)
export const wave5ClassicInputsComponents: Record<string, { id: string; Demo: FC; codeSnippet: string }> =
  Object.fromEntries(entries.map(({ implementation }) => [implementation.id, implementation]))
