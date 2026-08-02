<template>
	<div class="pa-4">
		<span class="text-h6">选择器测试</span>
		<v-divider class="my-4" />

		<div class="text-subtitle-2 mb-2">文章选择器</div>
		<v-btn color="primary" prepend-icon="mdi-file-document-outline" @click="showPostSelector = true">
			选择文章
		</v-btn>

		<div v-if="selected" class="mt-4">
			<v-chip closable @click:close="selected = null">
				{{ selected.title }} ({{ selected.slug }})
			</v-chip>
		</div>

		<v-divider class="my-4" />

		<div class="text-subtitle-2 mb-2">图片选择器</div>
		<v-btn color="primary" prepend-icon="mdi-image-outline" @click="showImageSelector = true">
			选择图片
		</v-btn>

		<div v-if="selectedImage" class="mt-4 d-flex align-center ga-3">
			<img class="image-demo-thumb" :src="selectedImage.url" :alt="selectedImage.filename" />
			<v-chip closable @click:close="selectedImage = null">
				{{ selectedImage.filename }}
			</v-chip>
		</div>

		<v-divider class="my-4" />

		<div class="text-subtitle-2 mb-2">图标 / 图片输入框</div>
		<IconImageField
			v-model="symbolValue"
			label="符号"
			placeholder="输入 URL，或从右侧选择图标 / 图片"
			style="max-width: 480px"
		/>
		<div v-if="symbolValue" class="text-caption text-medium-emphasis mt-1">
			当前值：{{ symbolValue }}
		</div>

		<PostSelector v-model="showPostSelector" @select="onPostSelected" />
		<ImageSelector v-model="showImageSelector" @select="onImageSelected" />
	</div>
</template>

<script setup lang="ts">
import { ref } from "vue";
import PostSelector from "../components/selector/PostSelector.vue";
import ImageSelector, { type ImageItem } from "../components/selector/ImageSelector.vue";
import IconImageField from "../components/form/IconImageField.vue";

const showPostSelector = ref(false);
const selected = ref<{ id: string; title: string; slug: string } | null>(null);

function onPostSelected(post: { id: string; title: string; slug: string }) {
	selected.value = post;
}

const showImageSelector = ref(false);
const selectedImage = ref<ImageItem | null>(null);

function onImageSelected(image: ImageItem) {
	selectedImage.value = image;
}

const symbolValue = ref("");
</script>

<style scoped>
.image-demo-thumb {
	width: 64px;
	height: 64px;
	object-fit: cover;
	border-radius: 8px;
	border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
</style>
