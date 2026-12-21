// Build the paper figures from specs.json: one standalone pgfplots document
// per spec, compiled to PDF with tectonic. Run from research/charts:
//   bun make-charts.ts && for f in *.tex; do tectonic -X compile "$f"; done
import { readFileSync, writeFileSync } from "node:fs";

interface Spec {
	title: string;
	subtitle: string;
	paper: string;
	watermark?: string;
	theme?: string;
	type: "bar" | "line";
	orientation?: string;
	labels: string[];
	series: { name: string; values: number[] }[];
}

const specs: [string, Spec][] = JSON.parse(readFileSync("specs.json", "utf8"));

const palette = ["mnBlue", "mnOrange", "mnNavy", "mnGrey"];

const escape = (s: string) =>
	s.replace(/\\/g, "\\textbackslash{}").replace(/([&%$#_{}])/g, "\\$1").replace(/~/g, "\\textasciitilde{}");

function chart(name: string, s: Spec): string {
	const multi = s.series.length > 1;
	const width = 14;
	const height = s.type === "line" ? 6.2 : 6.4;
	const barWidth = multi ? 0.55 : 0.6;

	const plots = s.series
		.map((ser, i) => {
			const coords = s.labels
				.map((l, j) => `(${escape(l)},${ser.values[j] ?? 0})`)
				.join(" ");
			if (s.type === "line") {
				return `\\addplot+[mark=*, line width=1pt, color=${palette[i % palette.length]}] coordinates {${coords}};\\addlegendentry{${escape(ser.name)}}`;
			}
			const n = s.series.length;
			const shift = multi ? ((i - (n - 1) / 2) * 10).toFixed(2) : "0";
			return `\\addplot+[ybar, bar width=${barWidth}cm, bar shift=${shift}pt, fill=${palette[i % palette.length]}!75, draw=${palette[i % palette.length]}, nodes near coords, nodes near coords style={font=\\tiny, color=mnGrey, rotate=90, anchor=west}] coordinates {${coords}};\\addlegendentry{${escape(ser.name)}}`;
		})
		.join("\n");

	const ylabel = s.series.length === 1 ? escape(s.series[0].name) : "";

	return `% Generated from specs.json by make-charts.ts - do not edit by hand.
\\documentclass[border=3pt]{standalone}
\\usepackage[T1]{fontenc}
\\usepackage{mathpazo}
\\usepackage{xcolor}
\\definecolor{mnNavy}{HTML}{0B1D33}
\\definecolor{mnBlue}{HTML}{2B7DE0}
\\definecolor{mnGrey}{HTML}{5A6572}
\\definecolor{mnLight}{HTML}{EDF2F8}
\\definecolor{mnOrange}{HTML}{C46A1B}
\\usepackage{pgfplots}
\\pgfplotsset{compat=1.18}
\\begin{document}
\\begin{tikzpicture}
\\begin{axis}[
  width=${width}cm, height=${height}cm,
  ybar${s.type === "line" ? "=0" : ""},%
  ${s.type === "line" ? "line join=round," : ""}%
  symbolic x coords={${s.labels.map(escape).join(",")}},
  xtick=data,
  x tick label style={font=\\scriptsize, color=mnNavy, rotate=${s.labels.length > 8 ? 30 : 0}, anchor=${s.labels.length > 8 ? "north east" : "north"}},
  y tick label style={font=\\scriptsize, color=mnGrey},
  ylabel style={font=\\small, color=mnNavy},
  ylabel={${ylabel}},
  title style={font=\\small, align=left, text width=${width}cm},
  title={\\textbf{\\color{mnNavy}${escape(s.title)}}\\\\[1pt]{\\normalsize\\itshape\\color{mnGrey}${escape(s.subtitle)}}},
  axis lines=left,
  ymajorgrids,
  major grid style={draw=mnNavy!10},
  axis line style={draw=mnGrey},
  tick style={draw=mnGrey},
  legend style={font=\\scriptsize, draw=none, fill=none, at={(0.5,-0.22)}, anchor=north, legend columns=${multi ? Math.min(s.series.length, 3) : 1}},
  enlarge x limits=0.08,
  ymin=0,
]
${plots}
\\end{axis}
\\end{tikzpicture}
\\end{document}
`;
}

for (const [name, spec] of specs) {
	writeFileSync(`${name}.tex`, chart(name, spec));
	console.log(`${name}.tex`);
}
