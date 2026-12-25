import { PrepareHeader } from "./parts/PrepareHeader";
import { PrepareWorkbench } from "./parts/PrepareWorkbench";


export default function PrepareSessionPage() {
    return (
        <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 sm:py-6">
            <PrepareHeader />
            <PrepareWorkbench />
        </div>
    );
}