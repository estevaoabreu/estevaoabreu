<script>
	import BibocasGuard from '$lib/components/BibocasGuard.svelte';

	export let data;
	export let form;

	let audioPlayer;

	function playEmergencyAudio() {
		if (audioPlayer) {
			// Append a timestamp to avoid browser caching the redirect response
			audioPlayer.src = `/bibocasemergencybutton/api/audio?t=${new Date().getTime()}`;
			audioPlayer.play().catch((e) => console.error('Error playing audio:', e));
		}
	}
</script>

<svelte:head>
	<title>Botão de Emergência da Bibocas</title>
	<meta name="robots" content="noindex, nofollow" />
</svelte:head>

<BibocasGuard authorized={data.authorized} {form}>
	<!-- Hidden audio element -->
	<audio bind:this={audioPlayer}></audio>

	<div class="content-box authorized">
		<h1>🚨 BOTÃO DE EMERGÊNCIA 🚨</h1>
		<p class="subtitle">
			Para usares quando mais precisares.
			<br />(ou quando quiseres)
			<br />Liga o som!
		</p>

		<div class="actions">
			<button class="big-button" on:click={playEmergencyAudio}> </button>
		</div>
	</div>
</BibocasGuard>

<style>
	h1 {
		color: #ebc5d3;
		font-size: 2.5rem;
		font-weight: 800;
		margin: 0 0 0.5rem 0;
		letter-spacing: -0.025em;
		text-align: center;
		font-family: Fixel;
	}

	.subtitle {
		color: #ebc5d3;
		font-size: 1rem;
		line-height: 1.5;
		margin-bottom: 2.5rem;
		text-align: center;
	}

	.actions {
		margin-top: 3.5rem;
		margin-bottom: 1.5rem;
		position: relative;
		display: flex;
		justify-content: center;
		width: 100%;
	}

	.big-button {
		background-color: #957186;
		width: 220px;
		height: 220px;
		border-radius: 50%;
		border: 8px solid #ebc5d3;
		font-size: 1.25rem;
		font-weight: 800;
		padding: 2rem;
		line-height: 1.3;
		font-family: inherit;
		position: relative;
		overflow: hidden;
		display: flex;
		align-items: center;
		justify-content: center;
		margin: 0 auto;
	}
</style>
