export interface ToolField {
	name: string;
	placeholder: string;
}

/** One toolkit tool: either a prepared search URL or a bookmarklet snippet. */
export interface ToolkitTool {
	label: string;
	fields?: ToolField[];
	url?: string;
	bookmarklet?: string;
}

export interface ToolkitSection {
	title: string;
	tools: ToolkitTool[];
}

export interface ToolkitPage {
	id: string;
	title: string;
	intro: string;
	sections: ToolkitSection[];
}
