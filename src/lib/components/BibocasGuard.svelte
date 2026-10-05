<script>
	import { enhance } from '$app/forms';
	import { onMount } from 'svelte';

	export let authorized = false;
	export let form = null;

	let container;

	onMount(() => {
		if (container) {
			container.style.opacity = '1';
		}
	});
</script>

<div class="emergency-wrapper" bind:this={container}>
	{#if authorized || form?.success}
		<slot />
	{:else}
		<div class="content-box login">
			<form method="POST" use:enhance>
				<div class="input-group">
					<input
						type="password"
						name="password"
						placeholder="Insere a palavra-passe"
						required
						autofocus
					/>
				</div>

				<button type="submit" class="submit-btn">Entrar</button>

				{#if form?.incorrect}
					<p class="error-msg">Password incorreta.</p>
				{/if}
			</form>
		</div>
	{/if}
</div>

<style>
	.emergency-wrapper {
		min-height: 100vh;
		width: 100%;
		display: flex;
		align-items: center;
		justify-content: center;
		background: #703d57;
		color: #ebc5d3;
		position: fixed;
		top: 0;
		left: 0;
		z-index: 9999;
		box-sizing: border-box;
		padding: 1rem;
	}

	.content-box {
		background: #957186;
		border-radius: 1.5rem;
		padding: 3rem 2.5rem;
		width: 100%;
		max-width: 440px;
		text-align: center;
		position: relative;
		overflow: hidden;
	}

	input {
		width: 100%;
		padding: 1rem 1.25rem;
		margin-bottom: 1rem;
		border-radius: 0.75rem;
		background: #957186;
		color: #ebc5d3;
		font-size: 1rem;
		border: 1px solid rgba(235, 197, 211, 0.4);
		box-sizing: border-box;
		outline: none;
	}

	input:focus {
		border: 1px solid #ebc5d3;
	}

	input::placeholder {
		color: rgba(235, 197, 211, 0.7);
	}

	.error-msg {
		position: absolute;
		bottom: 1rem;
		left: 0;
		width: 100%;
		margin: 0;
		color: #ebc5d3;
		font-size: 0.95rem;
		text-align: center;
	}

	.submit-btn {
		width: 100%;
		padding: 1rem;
		border-radius: 0.75rem;
		border: none;
		background: #703d57;
		color: #ebc5d3;
		font-size: 1.05rem;
		font-weight: 600;
		cursor: pointer;
	}
</style>
