import Modal from './Modal';

function ManualPlayerAdder({ isOpen, onClose, inputPlayer, onInputPlayerChange, onSubmit }) {
    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
        >
            <h2>Add a player by Steam ID</h2>
            <form onSubmit={onSubmit}>
                <label>
                    Steam account ID (SteamID32)
                    <input
                        type="text"
                        inputMode="numeric"
                        autoComplete="off"
                        pattern="[0-9]{1,10}"
                        maxLength={10}
                        value={inputPlayer.accountIdInput}
                        onChange={(event) => onInputPlayerChange('accountIdInput', event.target.value)}
                        aria-describedby="account-id-help"
                        required
                    />
                </label>
                <p id="account-id-help">
                    Enter the player's numeric 32-bit account ID, not their SteamID64.
                    This is equivalent to their friend code.
                </p>
                <button type="submit" disabled={inputPlayer.isAddingPlayer}>
                    {inputPlayer.isAddingPlayer ? 'Adding player...' : 'Add player'}
                </button>
            </form>
            {inputPlayer.errorMessage && <p role="alert">{inputPlayer.errorMessage}</p>}
        </Modal>
    )
}

export default ManualPlayerAdder;
