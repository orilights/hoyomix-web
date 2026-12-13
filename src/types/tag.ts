export interface VideoSource {
  source: string
  link: string
  id: string
  coverUrl: string | null
  duration?: number | null
}

export interface VideoFilter {
  sourceName: string
  sourceType: string
  title: string
}

export interface VideoLibrarySource {
  sourceName: string
  sourceType: string
  source: string
  count: number
}

export interface LibraryVideo extends VideoFilter, VideoSource {
  timestamp: number
}

export interface VideoTagData {
  sources: VideoSource[]
}
