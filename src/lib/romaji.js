// Kana → Hepburn-style romaji (hiragana + katakana), for vocabulary.
const ROM = "a i u e o ka ki ku ke ko sa shi su se so ta chi tsu te to na ni nu ne no ha hi fu he ho ma mi mu me mo ya yu yo ra ri ru re ro wa wo ga gi gu ge go za ji zu ze zo da ji zu de do ba bi bu be bo pa pi pu pe po".split(" ");
const KANA = "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをがぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽ";
const MAP = { ゔ: "vu", ゐ: "i", ゑ: "e" };
[...KANA].forEach((c, i) => (MAP[c] = ROM[i]));

const YOON = { ゃ: "a", ゅ: "u", ょ: "o" };
const SMALL_V = { ぁ: "a", ぃ: "i", ぅ: "u", ぇ: "e", ぉ: "o" };
const Y_BASE = "きしちにひみりぎじぢびぴゔ";
const toHira = (s) => s.replace(/[\u30a1-\u30f6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));

export function toRomaji(input = "") {
	const chars = [...toHira(String(input).replace(/[［\]\[］()（）～~〜]/g, ""))];
	let out = "";
	let sokuon = false;
	for (let i = 0; i < chars.length; i++) {
		const c = chars[i];
		const next = chars[i + 1];
		if (c === "っ") { sokuon = true; continue; }
		if (c === "ー") { const m = out.match(/[aiueo]$/); if (m) out += m[0]; continue; }
		let r;
		if (c === "ん") r = next && /[あいうえおやゆよ]/.test(next) ? "n'" : "n";
		else if (MAP[c]) {
			r = MAP[c];
			if (YOON[next] && Y_BASE.includes(c)) {
				const stem = r.slice(0, -1);
				r = /^(sh|ch|j)$/.test(stem) ? stem + YOON[next] : stem + "y" + YOON[next];
				i++;
			} else if (SMALL_V[next] && "ふゔうてでしちじ".includes(c)) {
				const stem = c === "う" ? "w" : r.slice(0, -1);
				r = (c === "ふ" ? "f" : c === "ゔ" ? "v" : stem) + SMALL_V[next];
				i++;
			}
		} else r = c;
		if (sokuon && /^[a-z]/.test(r)) r = (r.startsWith("ch") ? "t" : r[0]) + r;
		sokuon = false;
		out += r;
	}
	return out.trim();
}

// For search: "kōhī", "koohii", "kohi" all match; spaces/punctuation ignored.
export const normalizeRomaji = (s = "") =>
	s.normalize("NFD").toLowerCase().replace(/[^a-z]/g, "").replace(/ou|oo/g, "o").replace(/uu/g, "u").replace(/aa/g, "a").replace(/ii/g, "i").replace(/ee/g, "e");
