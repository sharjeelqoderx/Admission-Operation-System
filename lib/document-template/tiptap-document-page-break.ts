import { Node, mergeAttributes } from "@tiptap/core"
import type { Node as ProseMirrorNode } from "@tiptap/pm/model"
import { NodeSelection, TextSelection } from "@tiptap/pm/state"
import { DOCUMENT_PAGE_BREAK_CLASS, DOCUMENT_PAGE_LANG_ATTR } from "@/lib/document-template/a4-document"

function findPageBreakPosNear(doc: ProseMirrorNode, anchor: number) {
    let breakPos: number | null = null

    doc.nodesBetween(
        Math.max(0, anchor - 4),
        Math.min(doc.content.size, anchor + 4),
        (node, pos) => {
            if (node.type.name === "documentPageBreak") {
                breakPos = pos
            }
        }
    )

    return breakPos
}

export const DocumentPageBreak = Node.create({
    name: "documentPageBreak",
    group: "block",
    atom: true,
    selectable: true,
    draggable: false,

    addAttributes() {
        return {
            auto: {
                default: false,
                parseHTML: (element) => element.getAttribute("data-auto-page-break") === "true",
                renderHTML: (attributes) =>
                    attributes.auto ? { "data-auto-page-break": "true" } : {},
            },
            /** Language of the page that starts after this break ("de" | "en" | null = inherit). */
            lang: {
                default: null,
                parseHTML: (element) => {
                    const value = element.getAttribute(DOCUMENT_PAGE_LANG_ATTR)
                    return value === "de" || value === "en" ? value : null
                },
                renderHTML: (attributes) =>
                    attributes.lang ? { [DOCUMENT_PAGE_LANG_ATTR]: attributes.lang } : {},
            },
        }
    },

    parseHTML() {
        return [{ tag: `div.${DOCUMENT_PAGE_BREAK_CLASS}` }]
    },

    renderHTML({ HTMLAttributes }) {
        return [
            "div",
            mergeAttributes(HTMLAttributes, {
                class: DOCUMENT_PAGE_BREAK_CLASS,
                "data-page-break": "true",
                contenteditable: "false",
            }),
        ]
    },

    addCommands() {
        return {
            insertDocumentPageBreak:
                (lang?: "de" | "en" | null) =>
                ({ chain, state }) => {
                    const insertPos = state.selection.from

                    return chain()
                        .insertContentAt(insertPos, {
                            type: this.name,
                            attrs: { auto: false, lang: lang ?? null },
                        })
                        .command(({ tr, state: current }) => {
                            // Put the cursor on the page after the break so typing continues there.
                            // When the break ends up as the last node there is no paragraph to land
                            // in, so add one. (An inner chain().focus() used to reset the cursor to
                            // its position before the insert, leaving it above the break.)
                            const breakPos = findPageBreakPosNear(tr.doc, insertPos)
                            const breakNode = breakPos === null ? null : tr.doc.nodeAt(breakPos)
                            if (breakPos === null || !breakNode) return true

                            const afterBreak = breakPos + breakNode.nodeSize
                            if (afterBreak >= tr.doc.content.size) {
                                tr.insert(afterBreak, current.schema.nodes.paragraph.create())
                            }
                            tr.setSelection(TextSelection.near(tr.doc.resolve(afterBreak), 1))
                            return true
                        })
                        .scrollIntoView()
                        .run()
                },
        }
    },

    addKeyboardShortcuts() {
        return {
            Enter: ({ editor }) => {
                const { selection } = editor.state

                if (
                    selection instanceof NodeSelection &&
                    selection.node.type.name === this.name
                ) {
                    const afterBreak = selection.from + selection.node.nodeSize
                    editor
                        .chain()
                        .setTextSelection(afterBreak)
                        .focus()
                        .scrollIntoView()
                        .run()
                    return true
                }

                return false
            },
        }
    },
})

declare module "@tiptap/core" {
    interface Commands<ReturnType> {
        documentPageBreak: {
            insertDocumentPageBreak: (lang?: "de" | "en" | null) => ReturnType
        }
    }
}
