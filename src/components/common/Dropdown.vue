<script setup lang="ts">
import type { Placement } from '@floating-ui/vue'
import { autoUpdate, flip, offset, shift, size, useFloating } from '@floating-ui/vue'
import { computed, onBeforeUnmount, ref } from 'vue'
import { menuItemClass, menuPanelClass } from './menu-styles'

interface DropdownOption {
  label: string
  desc?: string
  onClick: () => void
  disabled?: boolean
}

interface Props {
  options: DropdownOption[]
  alignment?: 'left' | 'center' | 'right'
  position?: 'down' | 'up' | 'auto'
  dark?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  alignment: 'left',
  position: 'auto',
  dark: false,
})

const container = useTemplateRef<HTMLElement>('container')
const menu = useTemplateRef<HTMLElement>('menu')

const isOpen = ref(false)

const floatingPlacement = computed<Placement>(() => {
  const base = props.position === 'up' ? 'top' : 'bottom'
  if (props.alignment === 'left')
    return `${base}-start` as Placement
  if (props.alignment === 'right')
    return `${base}-end` as Placement
  return base
})

const middleware = computed(() => [
  offset(6),
  ...(props.position === 'auto' ? [flip()] : []),
  shift({ padding: 8 }),
  size({
    padding: 8,
    apply({ rects, availableWidth, availableHeight, elements }) {
      Object.assign(elements.floating.style, {
        minWidth: `${Math.min(rects.reference.width, Math.max(0, availableWidth))}px`,
        maxWidth: `${Math.max(0, availableWidth)}px`,
        maxHeight: `${Math.min(288, Math.max(0, availableHeight))}px`,
      })
    },
  }),
])

const { floatingStyles, isPositioned } = useFloating(container, menu, {
  placement: floatingPlacement,
  middleware,
  strategy: 'fixed',
  open: isOpen,
  whileElementsMounted: autoUpdate,
})

function toggleDropdown() {
  isOpen.value = !isOpen.value
  if (isOpen.value) {
    document.addEventListener('click', handleOutsideClick, true)
  }
  else {
    document.removeEventListener('click', handleOutsideClick, true)
  }
}

function handleOutsideClick(event: MouseEvent) {
  const path = event.composedPath()
  if ((container.value && path.includes(container.value)) || (menu.value && path.includes(menu.value)))
    return
  closeDropdown()
}

function closeDropdown() {
  isOpen.value = false
  document.removeEventListener('click', handleOutsideClick, true)
}

function selectOption(option: DropdownOption) {
  if (option.disabled)
    return
  option.onClick()
  closeDropdown()
}

onBeforeUnmount(() => {
  document.removeEventListener('click', handleOutsideClick, true)
})
</script>

<template>
  <div ref="container" class="relative inline-block" v-bind="$attrs">
    <div class="dropdown-trigger" @click.stop="toggleDropdown">
      <slot />
    </div>
  </div>

  <Teleport to="body">
    <Transition name="dropdown">
      <div
        v-if="isOpen"
        ref="menu"
        class="dropdown-menu"
        :class="menuPanelClass(dark)"
        :style="[floatingStyles, { visibility: isPositioned ? 'visible' : 'hidden' }]"
        @click.stop
      >
        <div
          v-for="(option, index) in options"
          :key="index"
          :class="menuItemClass(dark, option.disabled)"
          @click="selectOption(option)"
        >
          <span class="min-w-0">
            {{ option.label }}
            <span v-if="option.desc" class="ml-1 text-xs opacity-75">{{ option.desc }}</span>
          </span>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.dropdown-enter-active,
.dropdown-leave-active {
  transition: opacity 0.2s ease;
}

.dropdown-enter-from,
.dropdown-leave-to {
  opacity: 0;
}
</style>
