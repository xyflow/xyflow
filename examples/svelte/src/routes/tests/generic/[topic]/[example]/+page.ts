import { error } from '@sveltejs/kit';

// {topic}/components holds helpers for the flows, not flow configs
const flowConfigs = import.meta.glob<FlowConfig>(
	['/src/generic-tests/**/*.ts', '!/src/generic-tests/*/components/**'],
	{
		eager: true,
		import: 'default'
	}
);

/** @type {import('./$types').PageLoad} */
export function load({ params }) {
	const flowConfig = flowConfigs[`/src/generic-tests/${params.topic}/${params.example}.ts`];

	if (!flowConfig) {
		throw error(404, 'Not found');
	}

	return {
		flowConfig
	};
}
