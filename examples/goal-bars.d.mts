import type { VisualizationPlugin } from '../types/plugins.mjs'
export declare const goalBars: VisualizationPlugin
export declare const goalRequest: {
  family: 'charts'
  title: string
  fields: {category: 'Store',value:'Orders',target:'Goal'}
  data: {Store:string,Orders:number,Goal:number}[]
}
