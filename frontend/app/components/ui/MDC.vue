<script setup lang="ts">
import { computed, h, type VNodeChild } from 'vue'
import {
  parseMarkdown,
  type MarkdownBlockNode,
  type MarkdownInlineNode,
} from '#shared/utils/markdown'

const props = withDefaults(defineProps<{
  value?: string
}>(), {
  value: '',
})

const blocks = computed(() => parseMarkdown(props.value))

function isExternalHttpHref(href: string): boolean {
  return /^https?:\/\//i.test(href)
}

function renderInlineNodes(nodes: MarkdownInlineNode[]): VNodeChild[] {
  return nodes.map((node, index): VNodeChild => {
    switch (node.type) {
      case 'text':
        return node.value
      case 'strong':
        return h('strong', { key: index }, renderInlineNodes(node.children))
      case 'em':
        return h('em', { key: index }, renderInlineNodes(node.children))
      case 'code':
        return h('code', { key: index }, node.value)
      case 'link': {
        const externalAttrs = isExternalHttpHref(node.href)
          ? { target: '_blank', rel: 'noopener noreferrer' }
          : {}
        return h(
          'a',
          {
            key: index,
            href: node.href,
            ...externalAttrs,
          },
          renderInlineNodes(node.children),
        )
      }
    }
  })
}

function renderBlockNode(block: MarkdownBlockNode, index: number): VNodeChild {
  switch (block.type) {
    case 'heading':
      return h(
        `h${block.depth}`,
        { key: index, id: block.id },
        renderInlineNodes(block.children),
      )
    case 'paragraph':
      return h('p', { key: index }, renderInlineNodes(block.children))
    case 'code_block':
      return h(
        'pre',
        {
          key: index,
          ...(block.lang ? { 'data-lang': block.lang } : {}),
        },
        [
          h(
            'code',
            block.lang ? { class: `language-${block.lang}` } : {},
            block.code,
          ),
        ],
      )
    case 'blockquote':
      return h('blockquote', { key: index }, [
        h('p', renderInlineNodes(block.children)),
      ])
    case 'unordered_list':
      return h(
        'ul',
        { key: index },
        block.items.map((item, itemIdx) => h('li', { key: itemIdx }, renderInlineNodes(item))),
      )
    case 'ordered_list':
      return h(
        'ol',
        { key: index, start: block.start },
        block.items.map((item, itemIdx) => h('li', { key: itemIdx }, renderInlineNodes(item))),
      )
  }
}

const renderAst = () => blocks.value.map((block, index) => renderBlockNode(block, index))
</script>

<template>
  <div>
    <component :is="renderAst" />
  </div>
</template>
