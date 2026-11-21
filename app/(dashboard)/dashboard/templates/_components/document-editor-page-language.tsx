"use client"

import { memo, useSyncExternalStore } from "react"
import { useEditorState, type Editor } from "@tiptap/react"
import { Languages } from "lucide-react"
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select"
import { TEMPLATE_LOCALE_OPTIONS, type TemplateLocale } from "@/lib/document-template/locale"
import { getPageIndexForLayoutY, type A4SheetLayout } from "@/lib/document-template/a4-editor-pagination"

/**
 * Per-page language.
 *
 * A page's language is stored on the manual page break that STARTS the page
 * (`data-page-lang`); the first page uses the template (Letter) language and pages
 * without an explicit language inherit the previous page. The painted layout is the
 * source of truth for "which page is the cursor on", so pages created by overflow or
 * by blank paragraphs work too: choosing a language there pins a page break at the
 * start of that page.
 */

type PageLayoutInfo = {
    layoutRoot: HTMLElement
    sheetLayout: A4SheetLayout
    /** Effective language of every painted page. */
    pageLocales: TemplateLocale[]
}

const layoutByEditor = new WeakMap<Editor, PageLayoutInfo>()
const listenersByEditor = new WeakMap<Editor, Set<() => void>>()
const versionByEditor = new WeakMap<Editor, number>()

/** Called by the canvas after each layout pass so the selector can map cursor → page. */
export function registerEditorPageLayout(editor: Editor, info: PageLayoutInfo) {
    const previous = layoutByEditor.get(editor)
    layoutByEditor.set(editor, info)
    const changed =
        !previous ||
        previous.layoutRoot !== info.layoutRoot ||
        previous.sheetLayout !== info.sheetLayout ||
        previous.pageLocales.length !== info.pageLocales.length ||
        previous.pageLocales.some((value, index) => value !== info.pageLocales[index])
    if (!changed) return
    versionByEditor.set(editor, (versionByEditor.get(editor) ?? 0) + 1)
    listenersByEditor.get(editor)?.forEach((listener) => listener())
}

function subscribeToLayout(editor: Editor, listener: () => void) {
    let set = listenersByEditor.get(editor)
    if (!set) {
        set = new Set()
        listenersByEditor.set(editor, set)
    }
    set.add(listener)
    return () => {
        set?.delete(listener)
    }
}

type PageInfo = {
    /** Manual break that starts this page, if any. */
    breakPos: number | null
    /** Whether that break pins a language. */
    pinned: boolean
    /** Where a break would be inserted to start this page (first body block on it). */
    startPos: number | null
}

function measurePages(editor: Editor, info: PageLayoutInfo): PageInfo[] {
    const pageCount = Math.max(1, info.pageLocales.length)
    const pages: PageInfo[] = Array.from({ length: pageCount }, () => ({
        breakPos: null,
        pinned: false,
        startPos: null,
    }))
    const rootTop = info.layoutRoot.getBoundingClientRect().top

    editor.state.doc.forEach((node, offset) => {
        const dom = editor.view.nodeDOM(offset)
        if (!(dom instanceof HTMLElement)) return
        const rect = dom.getBoundingClientRect()
        if (node.type.name === "documentPageBreak") {
            if (node.attrs.auto) return
            // The break is stretched to the bottom of its page: content after it starts the next page.
            const page = Math.min(
                pageCount - 1,
                Math.max(0, getPageIndexForLayoutY(rect.bottom - rootTop + 1, info.sheetLayout))
            )
            pages[page].breakPos = offset
            pages[page].pinned = node.attrs.lang === "de" || node.attrs.lang === "en"
            return
        }
        const page = Math.min(
            pageCount - 1,
            Math.max(0, getPageIndexForLayoutY(rect.top - rootTop + 2, info.sheetLayout))
        )
        if (pages[page].startPos === null) pages[page].startPos = offset
    })

    return pages
}

function getCursorPageIndex(editor: Editor, info: PageLayoutInfo): number {
    try {
        const coords = editor.view.coordsAtPos(editor.state.selection.from)
        const y = (coords.top + coords.bottom) / 2 - info.layoutRoot.getBoundingClientRect().top
        return Math.min(
            Math.max(0, info.pageLocales.length - 1),
            Math.max(0, getPageIndexForLayoutY(y, info.sheetLayout))
        )
    } catch {
        return 0
    }
}

export type PageLanguageAtCursor = {
    /** Language of the page the cursor is on. */
    locale: TemplateLocale
    /** 0-based index of the page the cursor is on. */
    pageIndex: number
}

/** Language (and index) of the page under the cursor. */
export function getPageLanguageAtCursor(
    editor: Editor,
    templateLocale: TemplateLocale
): PageLanguageAtCursor {
    const info = layoutByEditor.get(editor)
    if (info && info.pageLocales.length > 0) {
        const pageIndex = getCursorPageIndex(editor, info)
        return { locale: info.pageLocales[pageIndex] ?? templateLocale, pageIndex }
    }

    // Layout not painted yet: fall back to the page breaks above the cursor.
    const cursor = editor.state.selection.from
    let locale = templateLocale
    let pageIndex = 0
    editor.state.doc.forEach((node, offset) => {
        if (offset >= cursor) return
        if (node.type.name !== "documentPageBreak" || node.attrs.auto) return
        pageIndex += 1
        if (node.attrs.lang === "de" || node.attrs.lang === "en") locale = node.attrs.lang
    })
    return { locale, pageIndex }
}

/**
 * Sets the language of ONE page. Page 1 is the template (Letter) language. Any other page
 * gets a page break at its start carrying the language; the next page is pinned to its
 * current language so it does not silently follow the change.
 */
export function setPageLanguage(
    editor: Editor,
    pageIndex: number,
    next: TemplateLocale,
    onTemplateLocaleChange: (locale: TemplateLocale) => void
): boolean {
    const info = layoutByEditor.get(editor)
    if (!info) return false
    const pages = measurePages(editor, info)
    if (pageIndex < 0 || pageIndex >= pages.length) return false

    type Op = { pos: number; mode: "set" | "insert"; lang: TemplateLocale }
    const ops: Op[] = []
    const plan = (index: number, lang: TemplateLocale): boolean => {
        const page = pages[index]
        if (page.breakPos !== null) {
            ops.push({ pos: page.breakPos, mode: "set", lang })
            return true
        }
        if (page.startPos !== null) {
            ops.push({ pos: page.startPos, mode: "insert", lang })
            return true
        }
        return false
    }

    if (pageIndex > 0 && !plan(pageIndex, next)) return false

    const following = pageIndex + 1
    if (following < pages.length && !pages[following].pinned) {
        const previous = info.pageLocales[following]
        if (previous && previous !== next) plan(following, previous)
    }

    if (ops.length > 0) {
        const { schema } = editor.state
        const tr = editor.state.tr
        // Highest position first so earlier positions stay valid.
        for (const op of ops.sort((a, b) => b.pos - a.pos)) {
            if (op.mode === "set") {
                const node = tr.doc.nodeAt(op.pos)
                if (node) tr.setNodeMarkup(op.pos, undefined, { ...node.attrs, lang: op.lang })
            } else {
                tr.insert(op.pos, schema.nodes.documentPageBreak.create({ auto: false, lang: op.lang }))
            }
        }
        editor.view.dispatch(tr)
    }

    if (pageIndex === 0) onTemplateLocaleChange(next)
    return true
}

export const DocumentEditorPageLanguage = memo(function DocumentEditorPageLanguage({
    editor,
    templateLocale,
    onTemplateLocaleChange,
}: {
    editor: Editor
    templateLocale: TemplateLocale
    onTemplateLocaleChange: (locale: TemplateLocale) => void
}) {
    // The toolbar does not re-render on selection-only changes, so subscribe explicitly,
    // and again whenever the painted layout (page → language) changes.
    useEditorState({
        editor,
        selector: ({ editor: current }) => ({
            from: current.state.selection.from,
            size: current.state.doc.content.size,
        }),
    })
    useSyncExternalStore(
        (listener) => subscribeToLayout(editor, listener),
        () => versionByEditor.get(editor) ?? 0,
        () => 0
    )

    const { locale, pageIndex } = getPageLanguageAtCursor(editor, templateLocale)

    return (
        <div
            className="flex items-center gap-1"
            title="Language of the page the cursor is on — header, signature, dates, titles and greetings of that page follow it. Page 1 is the Letter language."
        >
            <Languages className="size-3.5 text-muted-foreground" aria-hidden />
            <Select
                value={locale}
                onValueChange={(value) =>
                    setPageLanguage(editor, pageIndex, value as TemplateLocale, onTemplateLocaleChange)
                }
            >
                <SelectTrigger className="h-7 w-[150px] px-2 text-xs" aria-label="Page language">
                    <SelectValue />
                </SelectTrigger>
                <SelectContent className="z-[110]">
                    {TEMPLATE_LOCALE_OPTIONS.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                            {`Page ${pageIndex + 1} · ${option.label}`}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
        </div>
    )
})
