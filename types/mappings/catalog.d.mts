export namespace sources {
    namespace charts {
        let name: string;
        let authors: string;
        let url: string;
        let revision: string;
    }
    namespace diagrams {
        let name_1: string;
        export { name_1 as name };
        let authors_1: string;
        export { authors_1 as authors };
        let url_1: string;
        export { url_1 as url };
        let revision_1: string;
        export { revision_1 as revision };
    }
}
export const gallery: string[];
export const guide: string[];
export namespace forms {
    export { chartForms as charts };
    export { diagramForms as diagrams };
}
export const library: any[];
import { chartForms } from './charts.mjs';
import { diagramForms } from './diagrams.mjs';
