<script>
    import BibocasGuard from '$lib/components/BibocasGuard.svelte';

    export let data;
    export let form;
</script>

<svelte:head>
    <title>Bibocas Stats</title>
    <meta name="robots" content="noindex, nofollow" />
</svelte:head>

<BibocasGuard authorized={data.authorized} form={form}>
    <div class="content-box authorized">
        <h1>📊 STATS DASHBOARD 📊</h1>
        <p class="subtitle">Estêvão's Personal Stats Center.</p>
        
        <div class="actions">
            <!-- You can add your specific stats content here later -->
            <p style="color: #94a3b8; padding: 2rem;">Stats content will go here.</p>
        </div>
    </div>
</BibocasGuard>

<style>
    h1 {
        color: #f8fafc;
        font-size: 2.5rem;
        font-weight: 800;
        margin: 0 0 0.5rem 0;
        letter-spacing: -0.025em;
    }

    .subtitle {
        color: #94a3b8;
        font-size: 1rem;
        line-height: 1.5;
        margin-bottom: 2.5rem;
    }

    .actions {
        margin-top: 2rem;
        margin-bottom: 1.5rem;
        position: relative;
    }
</style>
